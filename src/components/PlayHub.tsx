import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useLeague } from '../state'
import { goTo } from '../tabs'
import { TiltCard } from './ui'
import { showWhatsNew } from './WhatsNew'

const ease = [0.16, 1, 0.3, 1] as const

function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

function left(ms: number) {
  if (ms <= 0) return '已开赛'
  const h = Math.floor(ms / 3600000)
  if (h >= 24) return `${Math.floor(h / 24)} 天 ${h % 24} 小时后锁定`
  const m = Math.floor((ms % 3600000) / 60000)
  return h ? `${h} 小时 ${m} 分后锁定` : `${m} 分钟后锁定`
}

/** 赛事频道里的「互动入口」：下一场竞猜倒计时 + 全明星投票 + 球员评分 */
export default function PlayHub() {
  const now = useNow()
  const { league } = useLeague()
  const next = league.games
    .filter((g) => g.A.team && g.B.team && g.status === 'upcoming' && g.startMs > now)
    .sort((x, y) => x.startMs - y.startMs)
    .slice(0, 2)
  const cards = [
    {
      id: 'predict',
      tag: 'PREDICT',
      title: '赛前竞猜',
      line: next.length
        ? next.map((g) => `${g.A.label} vs ${g.B.label}`).join(' · ')
        : '押虎币猜胜负，押对按彩池分钱',
      sub: next.length ? left(next[0].startMs - now) : '冠军竞猜 11月26日 12:35 前锁定',
      c1: '#f43f5e',
      c2: '#fb923c',
      icon: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2M16 3h5v5M21 3l-6 6',
    },
    {
      id: 'allstar',
      tag: 'ALL-STAR',
      title: '全明星投票',
      line: '提名你心中的球星，选出高一、高二首发五虎',
      sub: '每个年级可投 5 人 · 可随时改票',
      c1: '#a855c8',
      c2: '#f3ddae',
      icon: 'M12 2.5l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.4 5.9 20.9l1.5-6.8L2.2 9.5l6.9-.7z',
    },
    {
      id: 'ratings',
      tag: 'RATINGS',
      title: '球员评分',
      line: '给明星球员打星、写短评、看 2K 徽章',
      sub: '每人每名球员一票',
      c1: '#ec4899',
      c2: '#f9a8d4',
      icon: 'M4 19h16M7 16V9M12 16V5M17 16v-4',
    },
  ]
  return (
    <section className="relative mx-auto max-w-7xl px-5 pt-10 md:px-8 md:pt-14" aria-label="互动入口">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <div className="anton text-sm tracking-[0.3em] text-nk-300">GET IN THE GAME</div>
          <div className="flex items-center gap-2 font-display text-2xl font-black tracking-widest md:text-3xl">
            一起来玩
            <button onClick={showWhatsNew} className="anton rounded bg-rose-500 px-1.5 py-0.5 text-[11px] tracking-[0.2em] text-white">
              NEW
            </button>
          </div>
        </div>
        <button onClick={() => goTo('play')} className="text-sm font-bold tracking-wider text-nk-300 hover:text-white">
          全部互动 →
        </button>
      </div>
      <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        {cards.map((c, i) => (
          <TiltCard key={c.id} max={7} className="w-[78%] shrink-0 snap-start rounded-2xl md:w-auto">
          <motion.button
            onClick={() => goTo(c.id)}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: i * 0.08, ease }}
            whileTap={{ scale: 0.97 }}
            className="fx-haptic scope-dark group relative block h-full w-full overflow-hidden rounded-2xl p-5 text-left text-white"
            style={{ background: `linear-gradient(135deg, ${c.c1}, ${c.c2})` }}
          >
            <span aria-hidden className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15 blur-xl" />
            <svg aria-hidden viewBox="0 0 24 24" className="absolute -bottom-4 -right-3 h-28 w-28 text-white/20 transition group-hover:rotate-6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
              <path d={c.icon} />
            </svg>
            <div className="anton relative text-xs tracking-[0.3em] text-white/80">{c.tag}</div>
            <div className="relative mt-1 font-display text-2xl font-black tracking-widest">{c.title}</div>
            <div className="relative mt-2 line-clamp-2 min-h-10 text-sm leading-snug text-white/90">{c.line}</div>
            <div className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-xs font-bold tracking-wider">
              {c.sub} <span aria-hidden>→</span>
            </div>
          </motion.button>
          </TiltCard>
        ))}
      </div>
    </section>
  )
}
