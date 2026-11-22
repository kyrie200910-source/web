import { useState } from 'react'
import { getItem, setItem } from '../storage'
import { reportItem } from '../lib/cloud'

const KEY = 'wuhu-cup.reported'

/** 举报按钮：点一次变成「确认举报？」，再点才提交；同一条只能举报一次 */
export default function ReportButton({ kind, id, onHidden }: { kind: 'c' | 'p' | 'a'; id: number; onHidden?: () => void }) {
  const k = `${kind}${id}`
  const [done, setDone] = useState(() => (JSON.parse(getItem(KEY) || '[]') as string[]).includes(k))
  const [confirm, setConfirm] = useState(false)
  if (done) return <span className="text-[11px] text-white/30">已举报</span>
  return (
    <button
      onClick={async (e) => {
        e.stopPropagation()
        if (!confirm) {
          setConfirm(true)
          setTimeout(() => setConfirm(false), 3000)
          return
        }
        setDone(true)
        const list = JSON.parse(getItem(KEY) || '[]') as string[]
        setItem(KEY, JSON.stringify([...list, k].slice(-300)))
        try {
          if (await reportItem(kind, id)) onHidden?.()
        } catch {
          /* 忽略 */
        }
      }}
      className={`text-[11px] tracking-wider transition-colors ${confirm ? 'text-rose-400' : 'text-white/30 hover:text-white/60'}`}
      title="辱骂、人身攻击、刷屏、泄露隐私的内容可以举报，5 人举报后自动隐藏"
    >
      {confirm ? '确认举报？' : '举报'}
    </button>
  )
}
