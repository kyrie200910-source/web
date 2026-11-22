import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { getItem, setItem } from '../storage'
import { goTo, useTab } from '../tabs'

/** 新功能提醒：首次打开弹一次「2.0 上线」卡片；顶部横条 + 互动频道 NEW 角标，直到看过互动频道 */
const VER = 'v3'
const SEEN_MODAL = `wuhu-cup.whatsnew.${VER}`
const SEEN_PLAY = `wuhu-cup.whatsnew.${VER}.play`

let playSeen = getItem(SEEN_PLAY) === '1'
const subs = new Set<() => void>()
function markPlaySeen() {
  if (playSeen) return
  playSeen = true
  setItem(SEEN_PLAY, '1')
  subs.forEach((f) => f())
}
/** 互动频道还没逛过 → 显示 NEW */
export function useShowNew() {
  return !useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => playSeen,
  )
}

let openModal: (() => void) | null = null
/** 重新打开新功能介绍 */
export const showWhatsNew = () => openModal?.()

const ITEMS = [
  { to: 'allstar', tag: 'ALL-STAR', title: '全明星投票', desc: '提名你心中的球星，高一、高二各选首发五虎，生成首发图发班级群', c1: '#a855c8', c2: '#f3ddae', icon: 'M12 2.5l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.4 5.9 20.9l1.5-6.8L2.2 9.5l6.9-.7z' },
  { to: 'predict', tag: 'NEW · 虎币', title: '虎币竞猜', desc: '每人 100 虎币，每天签到 +20。押对按彩池分走所有人的虎币，押错就没了，冷门押中直接暴富', c1: '#f59e0b', c2: '#fde68a', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9.5c0-1 1.3-1.8 3-1.8s3 .8 3 1.8-1.3 1.6-3 2-3 1-3 2 1.3 1.8 3 1.8 3-.8 3-1.8M12 6v12' },
  { to: 'predict', tag: 'JINX', title: '虎币榜 · 毒奶榜', desc: '虎币最多的上虎币榜；输得最多的荣登「毒奶榜」，反着押稳赢', c1: '#f43f5e', c2: '#fb923c', icon: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2M16 3h5v5M21 3l-6 6' },
  { to: 'predict', tag: 'CHAMPION', title: '冠军竞猜', desc: '现在就押高一、高二的冠军，11 月 26 日第二阶段开打前锁定', c1: '#c9973f', c2: '#e7c58a', icon: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4' },
  { to: 'game', tag: 'LIVE', title: '实时比分', desc: '比赛中现场记分员实时录分，不在球场也能跟着看', c1: '#e11d48', c2: '#7c3aed', icon: 'M3 12h3l3-8 4 16 3-8h5' },
  { to: 'talk', tag: 'THE STANDS', title: '神评 · 楼中楼 · 回复提醒', desc: '看台可以回复别人的留言，有人回你会亮红点，每周点赞最高的上「本周神评」', c1: '#0ea5e9', c2: '#7dd3fc', icon: 'M4 4h16v11H9l-5 4zM8 9h8M8 12h5' },
]

export default function WhatsNew() {
  const [open, setOpen] = useState(false)
  const tab = useTab()
  useEffect(() => {
    openModal = () => setOpen(true)
    if (getItem(SEEN_MODAL) !== '1') {
      const t = setTimeout(() => setOpen(true), 1200)
      return () => clearTimeout(t)
    }
  }, [])
  useEffect(() => {
    if (tab === 'play') markPlaySeen()
  }, [tab])
  useEffect(() => {
    if (!open) return
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis
    lenis?.stop()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
      lenis?.start()
    }
  }, [open])
  const close = () => {
    setOpen(false)
    setItem(SEEN_MODAL, '1')
  }
  const go = (to: string) => {
    close()
    setTimeout(() => goTo(to), 200)
  }
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="scope-dark fixed inset-0 z-[90] flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="新功能上线" data-lenis-prevent>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={close} />
          <motion.div
            initial={{ y: 60, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="relative flex max-h-[90svh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-ink-900 text-white ring-1 ring-white/10 sm:rounded-3xl"
          >
            <div className="relative overflow-hidden bg-gradient-to-br from-nk-500 via-nk-700 to-ink-900 px-6 pb-6 pt-7">
              <span aria-hidden className="anton absolute -right-3 -top-6 text-[120px] leading-none text-white/10">2.0</span>
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15, type: 'spring' }} className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-black tracking-[0.25em]">
                <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-gold-300" /> NEW
              </motion.div>
              <div className="mt-3 font-display text-3xl font-black tracking-widest">虎币竞猜上线</div>
              <p className="mt-1 text-sm text-white/80">还有这些新玩法，点一个直接去玩</p>
              <button onClick={close} aria-label="关闭" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-black/25 text-white/90">
                ✕
              </button>
            </div>
            <ul className="flex-1 space-y-2 overflow-y-auto overscroll-contain p-4">
              {ITEMS.map((it, i) => (
                <motion.li key={it.title} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.07 }}>
                  <button onClick={() => go(it.to)} className="group flex w-full items-center gap-3 rounded-2xl bg-white/[0.05] p-3 text-left ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] active:scale-[0.98]">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{ background: `linear-gradient(135deg, ${it.c1}, ${it.c2})` }}>
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
                        <path d={it.icon} />
                      </svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="anton block text-[10px] tracking-[0.3em]" style={{ color: it.c2 }}>
                        {it.tag}
                      </span>
                      <span className="block font-display text-base font-black tracking-wider">{it.title}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-white/60">{it.desc}</span>
                    </span>
                    <span className="shrink-0 text-white/40 transition group-hover:translate-x-1 group-hover:text-white">→</span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <div className="border-t border-white/[0.06] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button onClick={() => go('play')} className="fx-haptic on-accent w-full rounded-full bg-gradient-to-r from-rose-500 via-nk-500 to-nk-700 py-3.5 font-black tracking-[0.25em] text-white shadow-lg">
                马上去玩 →
              </button>
              <p className="mt-2 text-center text-[11px] text-white/40">以后在底部「互动」频道都能找到</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** 顶部「新功能」横条：没逛过互动频道前一直显示（在导航栏下面） */
export function NewBanner() {
  const show = useShowNew()
  const tab = useTab()
  if (!show || tab === 'play') return null
  return (
    <motion.button
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      onClick={() => goTo('play')}
      className="scope-dark relative block w-full overflow-hidden bg-gradient-to-r from-rose-500 via-nk-600 to-nk-500 text-white"
    >
      <span className="mx-auto flex max-w-7xl items-center gap-2 px-5 py-2 text-[13px] font-bold tracking-wider md:px-8">
        <span className="anton shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-rose-600">NEW</span>
        <span className="min-w-0 flex-1 truncate text-left">虎币竞猜上线：每天签到 +20，押对分彩池</span>
        <span className="shrink-0 rounded-full bg-black/20 px-2.5 py-0.5 text-xs">去玩 →</span>
      </span>
    </motion.button>
  )
}
