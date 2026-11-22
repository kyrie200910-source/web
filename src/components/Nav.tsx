import { motion, useScroll, useMotionValueEvent, useSpring } from 'motion/react'
import { useState } from 'react'
import { TABS, goTo, useTab } from '../tabs'
import { useTabDots } from './TabBar'
import { NewBanner, useShowNew } from './WhatsNew'
import { season, teamById } from '../data/league'
import { useLeague } from '../state'
import { TeamBadge } from './ui'
import LogoMark from './LogoMark'
import { toggleTheme, useTheme } from '../theme'

export default function Nav() {
  const { home, setPicking } = useLeague()
  const homeTeam = home ? teamById(home) : undefined
  const tab = useTab()
  const dots = useTabDots()
  const isNew = useShowNew()
  const { scrollY, scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 })
  const [scrolled, setScrolled] = useState(false)

  useMotionValueEvent(scrollY, 'change', (v) => setScrolled(v > 24))

  return (
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-x-0 top-0 z-50"
    >
      <motion.div style={{ scaleX: progress }} className="progress-bar absolute inset-x-0 top-0 h-[2px] origin-left" />
      <div
        className={`transition-all duration-500 ${
          scrolled ? 'border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl' : 'border-b border-transparent'
        }`}
      >
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 md:h-[72px] md:px-8">
          <a href="#/game" className="flex shrink-0 items-center gap-3" onClick={(e) => { e.preventDefault(); goTo('game') }}>
            <LogoMark className="h-9 w-9 md:h-10 md:w-10" />
            <div className="leading-tight">
              <div className="font-display text-lg font-black tracking-[0.18em]">{season.name}</div>
              <div className="num text-[10px] font-semibold tracking-[0.32em] text-nk-300/70">
                WUHU CUP
              </div>
            </div>
          </a>

          <ul className="hidden items-center gap-1 rounded-full bg-white/[0.04] p-1 ring-1 ring-white/[0.08] lg:flex">
            {TABS.map((t) => {
              const on = t.id === tab
              const n = dots[t.id] ?? 0
              return (
                <li key={t.id}>
                  <button
                    onClick={() => goTo(t.id)}
                    aria-current={on ? 'page' : undefined}
                    className={`relative flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-bold tracking-wider transition-colors ${on ? 'text-white' : 'text-white/55 hover:text-white'}`}
                  >
                    {on && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-nk-500/40 to-nk-700/40 ring-1 ring-nk-400/40" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round"><path d={t.icon} /></svg>
                    {t.label}
                    {n > 0 && <span className="num grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] text-white">{n > 9 ? '9+' : n}</span>}
                    {t.id === 'play' && isNew && n === 0 && <span className="anton rounded bg-rose-500 px-1 text-[9px] tracking-wider text-white">NEW</span>}
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => setPicking(true)}
              title="切换主队"
              className="group flex items-center gap-2 rounded-full bg-white/[0.05] py-1 pl-1 pr-3 ring-1 ring-white/10 transition hover:bg-white/[0.09] hover:ring-white/20"
            >
              {homeTeam ? (
                <>
                  <TeamBadge team={homeTeam} size={28} />
                  <span className="hidden text-sm tracking-wider sm:inline">{homeTeam.name}</span>
                  <svg width="12" height="12" viewBox="0 0 12 12" className="text-white/40 transition group-hover:rotate-180 group-hover:text-white">
                    <path d="M2 4.5h8M10 4.5 7.5 2M10 7.5H2M2 7.5 4.5 10" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
                  </svg>
                </>
              ) : (
                <>
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-nk-500/30 text-nk-200">＋</span>
                  <span className="text-sm tracking-wider">选择主队</span>
                </>
              )}
            </button>
          </div>
        </nav>
      </div>
      <NewBanner />

    </motion.header>
  )
}

/** 配色切换：夜场 ↔ 青春活力 */
function ThemeToggle() {
  const theme = useTheme()
  const light = theme === 'light'
  return (
    <button
      onClick={(e) => toggleTheme(e)}
      title={light ? '切换到夜场配色' : '切换到青春活力配色'}
      aria-label="切换配色"
      className="relative flex h-10 items-center gap-1 rounded-full bg-white/[0.05] p-1 ring-1 ring-white/10 transition hover:ring-white/25"
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 34 }}
        className={`absolute top-1 h-8 w-8 rounded-full ${light ? 'left-[calc(100%-36px)] bg-gradient-to-br from-gold-300 to-gold-500' : 'left-1 bg-gradient-to-br from-nk-500 to-nk-800'}`}
      />
      <span className={`relative grid h-8 w-8 place-items-center transition-colors ${light ? 'text-white/40' : 'text-white'}`}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>
      </span>
      <span className={`relative grid h-8 w-8 place-items-center transition-colors ${light ? 'text-white on-accent' : 'text-white/40'}`}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" fill="currentColor" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      </span>
    </button>
  )
}
