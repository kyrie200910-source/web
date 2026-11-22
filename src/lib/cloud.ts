/**
 * 互动数据（加油数、讨论区、球员评分）—— 腾讯云 CloudBase PostgreSQL，通过 REST 网关访问。
 *
 * 安全说明：
 * - 前端里的 VITE_CB_PUBLISHABLE_KEY 是「可公开密钥」（anon 匿名角色），不是管理员密码。
 *   它只能读公开数据、调用 cheer / post_comment / like_comment / rate_player 等受限函数，
 *   不能直接改表、删数据、看隐藏字段。
 * - 所有写操作在数据库函数里按「设备 / IP / 班级」限速（见 sql/v2-hardening.sql），
 *   连点工具、脚本刷量都会被截断。
 * - 后端停服（402 等）时前端进入「维护模式」，显示快照，不再假装计数。
 */
import { getItem, setItem } from '../storage'

const ENV = 'international-stork-d4bl088a3cbb'
const BASE = `https://${ENV}.api.tcloudbasegateway.com/v1/rdb/rest`
const KEY = import.meta.env.VITE_CB_PUBLISHABLE_KEY as string | undefined
/** 设为 '1' 时整站互动功能关闭（只读快照） */
const PAUSED = import.meta.env.VITE_INTERACT_PAUSED === '1'

export const cloudEnabled = !!KEY && !PAUSED

/** 后端不可用（停服、密钥失效、网络问题） */
export class DownError extends Error {}
/** 被限速 / 业务拒绝（发太快等） */
export class RejectError extends Error {}

/* ---------- 后端健康状态：任一请求判定停服后，全站进入维护模式 ---------- */
let down = !cloudEnabled
const downSubs = new Set<(d: boolean) => void>()
export const isDown = () => down
export function onDownChange(f: (d: boolean) => void) {
  downSubs.add(f)
  return () => downSubs.delete(f)
}
function setDown(v: boolean) {
  if (down === v) return
  down = v
  downSubs.forEach((f) => f(v))
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  if (!cloudEnabled) throw new DownError('paused')
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 10000)
  let res: Response
  try {
    res = await fetch(`${BASE}/${path}`, {
      ...init,
      signal: ctl.signal,
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init?.headers || {}) },
    })
  } catch {
    clearTimeout(timer)
    throw new DownError('network')
  }
  clearTimeout(timer)
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    /* 非 JSON */
  }
  if (res.ok) {
    setDown(false)
    return data as T
  }
  const msg = (data as { message?: string } | null)?.message || `HTTP ${res.status}`
  // 402 停服 / 401 403 密钥失效 / 5xx：视为后端不可用
  if (res.status === 402 || res.status === 401 || res.status === 403 || res.status >= 500) {
    setDown(true)
    throw new DownError(msg)
  }
  throw new RejectError(msg)
}

const rpc = <T>(fn: string, args: Record<string, unknown>) => req<T>(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })

/* ---------- 设备标识：用于限速和点赞去重（随机生成，不含任何个人信息） ---------- */
let deviceId = ''
export function device() {
  if (deviceId) return deviceId
  deviceId = getItem('wuhu-cup.device') || ''
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(deviceId)) {
    const b = new Uint8Array(18)
    crypto.getRandomValues(b)
    deviceId = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    setItem('wuhu-cup.device', deviceId)
  }
  return deviceId
}

/* ---------- 加油 ---------- */
export type CheerRow = { team_id: string; count: number }
export const fetchCheers = () => req<CheerRow[]>('cheers?select=team_id,count')
export const sendCheer = (team: string, n: number) => rpc<number>('cheer', { p_team: team, p_n: n, p_device: device() })

/* ---------- 讨论区 ---------- */
export type Comment = {
  id: number
  created_at: string
  nickname: string
  team_id: string | null
  content: string
  likes: number
  parent_id?: number | null
  reply_to?: string | null
  replies?: number
}
const C_COLS = 'id,created_at,nickname,team_id,content,likes,parent_id,reply_to,replies'
export const fetchComments = (limit = 40) => req<Comment[]>(`comments?select=${C_COLS}&parent_id=is.null&order=created_at.desc&limit=${limit}`)
/** 一批主评论下面的全部回复（按时间正序） */
export const fetchCommentReplies = (parents: number[]) =>
  parents.length ? req<Comment[]>(`comments?select=${C_COLS}&parent_id=in.(${parents.join(',')})&order=id.asc&limit=1000`) : Promise.resolve([] as Comment[])
/** 追评：parent 是主评论，target 是被回复的那条（主评论本身或楼里的回复） */
export const replyComment = (parent: number, target: number | null, nick: string, team: string | null, content: string) =>
  rpc<number>('reply_comment', { p_parent: parent, p_target: target, p_nick: nick, p_team: team ?? '', p_content: content, p_device: device() })
export const postComment = (nick: string, team: string | null, content: string) =>
  rpc<number>('post_comment', { p_nick: nick, p_team: team ?? '', p_content: content, p_device: device() })
export const likeComment = (id: number) => rpc<number>('like_comment', { p_id: id, p_device: device() })

/** 把数据库返回的拒绝原因翻成人话 */
export function rejectText(e: unknown) {
  const m = e instanceof Error ? e.message : ''
  if (e instanceof DownError) return '互动区维护中，稍后再试'
  const map: [RegExp, string][] = [
    [/reply too fast/, '回复太快啦，歇 10 秒再来'],
    [/too fast/, '发得太快啦，歇 20 秒再来'],
    [/thread full/, '这层楼已经盖满了，去别处聊聊吧'],
    [/gone/, '这条评论已经不在了'],
    [/daily limit/, '今天发言次数用完了，明天再来'],
    [/too busy/, '看台太热闹了，稍后再试'],
    [/paused/, '互动功能暂时关闭了'],
    [/blocked/, '操作过于频繁，已被暂时限制，稍后再试'],
    [/uncivil/, '文明观赛，换个说法吧～'],
    [/no links/, '不能发链接哦'],
    [/no contact/, '不能留手机号、QQ、微信等联系方式'],
    [/reserved nick/, '昵称不能冒充官方，也别当别人的「爸爸」哦'],
    [/duplicate/, '同样的内容别重复刷屏啦'],
    [/empty/, '内容不能为空'],
  ]
  return map.find(([r]) => r.test(m))?.[1] ?? '发送失败，稍后再试'
}

/** 去掉零宽字符、控制字符等不可见内容（服务端也会再清洗一遍） */
export function cleanText(s: string) {
  return s
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '')
    .replace(/[ \t\u3000]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
const RESERVED = /(管理员|官方|组委会|裁判长|admin|系统|爸爸|爹|老子)/i
/** 前端预检（和服务端规则一致，提前给出友好提示） */
export function precheck(nick: string, content: string): string | null {
  if (RESERVED.test(nick)) return '昵称不能冒充官方，也别当别人的「爸爸」哦'
  if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|cn|net|top|xyz|cc|me|io|org|vip|club|site)\b)/i.test(content)) return '不能发链接哦'
  if (/\d{7,}/.test(content.replace(/[\s-]/g, '')) || /(qq|vx|wx|v信|威信|微信|薇信|扣扣|加我)[^a-z0-9]{0,5}[a-z0-9_-]{4,}/i.test(content)) return '不能留手机号、QQ、微信等联系方式'
  if (isUncivil(nick + content)) return '文明观赛，换个说法吧～'
  return null
}

/* ---------- 简单的文明用语过滤（前端兜底，后台可隐藏违规留言） ---------- */
const BAD = ['傻逼', '傻b', 'sb', '煞笔', '沙比', '操你', '草你', '你妈', '尼玛', '滚蛋', '去死', '垃圾班', '废物', '智障', '脑残', '贱人', '婊', '畜生', '杂种', '白痴', '弱智', 'cnm', 'nmsl', 'tmd', '他妈的', 'fuck', 'shit', '司马', '死妈', '扎啤', '死🐴', '你🐴', '乐子逼', '有微信', '微信多少', '联系方式', '性感', '肚脐', '诱惑', '微信号', '身材', '我儿子', '是我儿', '我孙子', '我大儿', '乖儿子']
export function isUncivil(s: string) {
  const t = s.toLowerCase().replace(/[\s.\-_·•*]+/g, '')
  return BAD.some((w) => t.includes(w))
}

/* ---------- 停服时的静态快照（public/snapshot.json，部署时更新） ---------- */
export type Snapshot = { at: string; cheers: Record<string, number>; comments?: Comment[] }
let snapP: Promise<Snapshot | null> | null = null
export function loadSnapshot() {
  snapP ??= fetch(`${import.meta.env.BASE_URL}snapshot.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? (r.json() as Promise<Snapshot>) : null))
    .catch(() => null)
  return snapP
}

/* ---------- 球员评分 ---------- */
export type PlayerStat = { player_id: string; cnt: number; score10: number; s5: number; s4: number; s3: number; s2: number; s1: number }
export type PlayerComment = {
  id: number
  player_id: string
  created_at: string
  nickname: string
  content: string
  score: number | null
  likes: number
  parent_id?: number | null
  reply_to?: string | null
  replies?: number
  pinned?: boolean
}
const P_COLS = 'id,player_id,created_at,nickname,content,score,likes,parent_id,reply_to,replies,pinned'
export const fetchPlayerStats = () => req<PlayerStat[]>('player_stats?select=*')
export const fetchMyRatings = () => rpc<{ player_id: string; score: number }[]>('my_ratings', { p_device: device() })
export const ratePlayer = (player: string, score: number) => rpc<PlayerStat>('rate_player', { p_player: player, p_score: score, p_device: device() })
export const fetchPlayerComments = (player: string, order: 'hot' | 'new' = 'hot', limit = 50) =>
  req<PlayerComment[]>(
    `player_comments?select=${P_COLS}&parent_id=is.null&player_id=eq.${encodeURIComponent(player)}&order=${order === 'hot' ? 'pinned.desc,likes.desc,id.desc' : 'id.desc'}&limit=${limit}`,
  )
/** 每名球员最热的一条短评（卡片上展示） */
export const fetchHotComments = () =>
  req<PlayerComment[]>(`player_comments?select=${P_COLS}&parent_id=is.null&order=pinned.desc,likes.desc,id.desc&limit=200`)
export const fetchPlayerReplies = (parents: number[]) =>
  parents.length
    ? req<PlayerComment[]>(`player_comments?select=${P_COLS}&parent_id=in.(${parents.join(',')})&order=id.asc&limit=1000`)
    : Promise.resolve([] as PlayerComment[])
export const replyPlayerComment = (parent: number, target: number | null, nick: string, content: string) =>
  rpc<number>('reply_player_comment', { p_parent: parent, p_target: target, p_nick: nick, p_content: content, p_device: device() })
export const postPlayerComment = (player: string, nick: string, content: string) =>
  rpc<number>('post_player_comment', { p_player: player, p_nick: nick, p_content: content, p_device: device() })
export const likePlayerComment = (id: number) => rpc<number>('like_player_comment', { p_id: id, p_device: device() })

/* ---------- 举报：5 台不同设备举报后自动隐藏 ---------- */
export const reportItem = (kind: 'c' | 'p' | 'a', id: number) => rpc<boolean>('report_item', { p_kind: kind, p_id: id, p_device: device() })

/* ---------- 赛前竞猜 / 冠军竞猜（sql/v7-predict-allstar.sql） ---------- */
export type PickGame = { no: number; grade: 'g1' | 'g2'; stage: number; start_at: string; a: string | null; b: string | null; a_score: number | null; b_score: number | null }
export type PickSplit = { game_no: number; a_cnt: number; b_cnt: number; a_pool: number; b_pool: number }
export type PickRow = { game_no: number; side: 'a' | 'b'; margin: 1 | 2 | 3; stake: number; net?: number; settled?: boolean }
export type PickBoardRow = { nick: string; team: string | null; settled: number; hits: number; coins: number; rk: number }
export type PickClassRow = { team: string; fans: number; avg_coins: number; hit_rate: number }
export type MyPickStats = { settled?: number; hits?: number; pts?: number; rk?: number; total?: number }
/** 分差档位 */
export const MARGINS = { 1: '1–5 分', 2: '6–10 分', 3: '11 分以上' } as const
export const fetchPickGames = () => req<PickGame[]>('pick_games?select=*&order=no.asc')
export const fetchPickSplit = () => req<PickSplit[]>('pick_split?select=*')
export const fetchMyPicks = () => rpc<PickRow[]>('my_picks', { p_device: device() })
export const fetchPickBoard = () => req<PickBoardRow[]>('pick_board?select=*')
export type JinxRow = { nick: string; team: string | null; settled: number; misses: number; lost: number }
export const fetchJinxBoard = () => req<JinxRow[]>('pick_jinx_board?select=*')
export const fetchPickClassBoard = () => req<PickClassRow[]>('pick_class_board?select=*')
export const fetchMyPickStats = () => rpc<MyPickStats>('my_pick_stats', { p_device: device() })
export const pickGame = (no: number, side: 'a' | 'b', margin: number, stake: number, nick: string, team: string | null) =>
  rpc<{ a: number; b: number; a_pool: number; b_pool: number; balance: number }>('pick_game', {
    p_no: no,
    p_side: side,
    p_margin: margin,
    p_stake: stake,
    p_nick: nick,
    p_team: team ?? '',
    p_device: device(),
  })
/** 虎币钱包：起始 100，每天签到 +20，押注 10–200，彩池分钱（sql/v11-coins.sql） */
export type Wallet = { balance: number; settled: number; hits: number; lost: number; locked: number; claimed: boolean; rk: number | null; total: number }
export const STAKES = [10, 20, 50, 100, 200] as const
export const fetchWallet = () => rpc<Wallet>('my_wallet', { p_device: device() })
export const claimDaily = () => rpc<Wallet>('claim_daily', { p_device: device() })
/** 冠军竞猜：第二阶段开打（11 月 26 日 12:35）前可改 */
export const CHAMP_LOCK = Date.parse('2026-11-26T12:35:00+08:00')
export type ChampSplit = { grade: 'g1' | 'g2'; team: string; cnt: number }
export const fetchChampSplit = () => req<ChampSplit[]>('champ_split?select=*')
export const fetchMyChampions = () => rpc<{ grade: 'g1' | 'g2'; team: string }[]>('my_champions', { p_device: device() })
export const pickChampion = (grade: 'g1' | 'g2', team: string) => rpc<null>('pick_champion', { p_grade: grade, p_team: team, p_device: device() })

/* ---------- 全明星投票 ---------- */
export type AllstarRow = { id: number; name: string; team: string; grade: 'g1' | 'g2'; votes: number; created_at: string }
export const ALLSTAR_PER_GRADE = 5
export const fetchAllstars = () => req<AllstarRow[]>('allstar_board?select=*&order=votes.desc,id.asc')
export const fetchMyAllstar = () => rpc<{ nominee_id: number }[]>('my_allstar', { p_device: device() })
export const nominateAllstar = (name: string, team: string) => rpc<number>('allstar_nominate', { p_name: name, p_team: team, p_device: device() })
export const voteAllstar = (id: number, on: boolean) => rpc<number>('allstar_vote', { p_id: id, p_on: on, p_device: device() })

/** 竞猜 / 全明星的拒绝原因（其余沿用 rejectText） */
export function playText(e: unknown) {
  const m = e instanceof Error ? e.message : ''
  const map: [RegExp, string][] = [
    [/locked/, '已经开赛，竞猜锁定了'],
    [/no coins/, `虎币不够了${(m.match(/no coins (\d+)/) ?? [])[1] ? `，这场最多还能押 ${(m.match(/no coins (\d+)/) ?? [])[1]}` : ''}，明天签到再来`],
    [/bad stake/, '每场押 10–200 虎币'],
    [/not open/, '对阵还没确定，晚点再来'],
    [/eliminated/, '这个班已经被淘汰了'],
    [/bad name/, '名字要 2–4 个汉字，且不能提名老师'],
    [/ballot full/, `每个年级最多选 ${ALLSTAR_PER_GRADE} 人，先取消一个`],
    [/full/, '提名名单已满'],
    [/gone/, '这位候选人已经不在名单里了'],
  ]
  return map.find(([r]) => r.test(m))?.[1] ?? rejectText(e)
}

/* ---------- 本周神评 ---------- */
export type HotItem = { kind: 'c' | 'p'; id: number; nickname: string; content: string; likes: number; created_at: string; player_id: string | null }
export const fetchHotWeek = () => req<HotItem[]>('hot_week?select=*')

/* ---------- 比分（记分后台录入，全站实时生效；sql/v8-admin-score.sql） ---------- */
export type ScoreRow = { no: number; a: string | null; b: string | null; a_score: number | null; b_score: number | null; live: boolean; live_a: number | null; live_b: number | null }
export const fetchScores = () => req<ScoreRow[]>('pick_games?select=no,a,b,a_score,b_score,live,live_a,live_b&order=no.asc')
type AdminRes = { error?: string | null; ok?: boolean }
export const adminCheck = (token: string) => rpc<AdminRes>('admin_check', { p_token: token })
export const adminSetScore = (token: string, no: number, a: number | null, b: number | null, mode: 'live' | 'final' | 'clear') =>
  rpc<AdminRes & Partial<ScoreRow>>('admin_set_score', { p_token: token, p_no: no, p_a: a, p_b: b, p_mode: mode })
export const adminSetTeams = (token: string, no: number, a: string, b: string) => rpc<AdminRes>('admin_set_teams', { p_token: token, p_no: no, p_a: a, p_b: b })
