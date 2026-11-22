/**
 * 频道（页面分区）：功能变多以后，一屏一屏往下翻太乱，按用途分成 4 个频道。
 * 地址栏用 #/play 这种形式；旧的区块锚点（#talk、#ratings…）会自动跳到所在频道再滚动过去。
 */
import { useSyncExternalStore } from 'react'

export type Tab = 'game' | 'play' | 'stands' | 'honor'

export const TABS: { id: Tab; label: string; short: string; icon: string }[] = [
  { id: 'game', label: '赛事', short: '赛事', icon: 'M7 2v3M17 2v3M3 9h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z' },
  { id: 'play', label: '竞猜 · 投票', short: '互动', icon: 'M12 2.5l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.4 5.9 20.9l1.5-6.8L2.2 9.5l6.9-.7z' },
  { id: 'stands', label: '看台', short: '看台', icon: 'M4 4h16v11H9l-5 4zM8 9h8M8 12h5' },
  { id: 'honor', label: '荣誉殿堂', short: '荣誉', icon: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4' },
]

/** 每个区块属于哪个频道 */
export const SECTION_TAB: Record<string, Tab> = {
  top: 'game',
  my: 'game',
  recent: 'game',
  schedule: 'game',
  bracket: 'game',
  predict: 'play',
  allstar: 'play',
  ratings: 'play',
  cheer: 'play',
  talk: 'stands',
  sideline: 'stands',
  legacy: 'honor',
  leaders: 'honor',
}

const isTab = (s: string): s is Tab => TABS.some((t) => t.id === s)

function fromHash(): { tab: Tab; target?: string } {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''))
  if (isTab(h)) return { tab: h }
  if (SECTION_TAB[h]) return { tab: SECTION_TAB[h], target: h }
  return { tab: 'game' }
}

let state = fromHash()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

function scrollToId(id: string | undefined) {
  const lenis = (window as unknown as { __lenis?: { scrollTo: (t: number | HTMLElement, o?: object) => void } }).__lenis
  if (!id || id === 'top') {
    if (lenis) lenis.scrollTo(0, { immediate: true })
    else scrollTo({ top: 0 })
    return
  }
  let tries = 0
  const go = () => {
    const el = document.getElementById(id)
    if (el) {
      if (lenis) lenis.scrollTo(el, { offset: 0 })
      else el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (tries++ < 30) setTimeout(go, 50)
  }
  requestAnimationFrame(go)
}

/** 跳到频道或某个区块 */
export function goTo(target: string) {
  const tab: Tab | undefined = isTab(target) ? target : SECTION_TAB[target]
  if (!tab) return
  const changed = tab !== state.tab
  state = { tab, target: isTab(target) ? undefined : target }
  history.replaceState(null, '', `#/${tab}`)
  emit()
  if (changed && isTab(target)) scrollToId('top')
  else scrollToId(state.target)
}

export function useTab() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state.tab,
  )
}

let installed = false
/** 接管页面内所有 #锚点 链接：先切频道再滚动 */
export function installAnchorRouting() {
  if (installed) return
  installed = true
  addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null
      if (!a) return
      const id = a.getAttribute('href')!.replace(/^#\/?/, '')
      if (!isTab(id) && !SECTION_TAB[id]) return
      e.preventDefault()
      e.stopPropagation()
      goTo(id)
    },
    true,
  )
  addEventListener('hashchange', () => {
    const s = fromHash()
    if (s.tab !== state.tab || s.target) goTo(s.target ?? s.tab)
  })
  // 首次打开带区块锚点（如分享出去的 #talk）
  if (state.target) setTimeout(() => scrollToId(state.target), 400)
}
