import { Progress } from '@ui-sdk/react/progress'
import { Tooltip, TooltipContent, TooltipTrigger, createTooltipController } from '@ui-sdk/react/tooltip'
import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Flow } from './Flow.tsx'
import { useLang } from '../hooks.ts'
import { num, pct, t } from '../i18n.ts'
import type { campaignNumbers } from '../derive.ts'

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const barStyle = (r: number): CSSProperties => ({ transform: `scaleX(${clamp01(r).toFixed(4)})` })
const ROWS = [['fClaimed', 'claimed', null], ['fDelivered', 'delivered', 'tipPrevClaimed'], ['fApproved', 'approved', 'tipPrevDelivered'], ['fLive', 'live', 'tipPrevApproved']] as const
type Key = (typeof ROWS)[number][1]
const ORDER: Key[] = ['claimed', 'delivered', 'approved', 'live']

type Props = { n: ReturnType<typeof campaignNumbers>; ratio: Record<string, number>; bars: Record<string, number>; vals: Record<string, number>; live: boolean }

export function FunnelRows({ n, ratio, bars, vals, live }: Props) {
  useLang()
  const [ctl] = useState(() => createTooltipController<Key>())
  const [on, setOn] = useState<Key | null>(null)
  const fills = useRef<Partial<Record<Key, HTMLElement | null>>>({})
  const [fillAnchor] = useState(() => ({ getBoundingClientRect: () => (fills.current[ctl.getPayload() as Key] ?? document.body).getBoundingClientRect() }))
  const counts: Record<Key, number> = { claimed: n.claimed, delivered: n.delivered, approved: n.approved, live: n.live }
  const lineTwo = (k: Key) => {
    if (k === 'claimed') return t('tipReserved', { n: counts.claimed, total: n.posts })
    const prev = counts[ORDER[ORDER.indexOf(k) - 1]]
    const row = ROWS.find((r) => r[1] === k)!
    return t('tipConv', { p: pct(prev ? counts[k] / prev : 0), prev: t(row[2]!) })
  }
  return (
    <div className="funnel" data-dim={on ? '' : undefined}>
      <Tooltip controller={ctl} delay={80} toggleable onOpenChange={(open) => { if (!open) setOn(null) }}>
        {ROWS.map(([k, key]) => (
          <div className="frow" key={key} data-key={key} data-on={on === key ? '' : undefined}><span className="fl">{t(k)}</span>
            <TooltipTrigger payload={key} render={<Progress className="ft" value={Math.round(clamp01(ratio[key]) * 100)} aria-label={t(k)} tabIndex={0} onPointerEnter={() => setOn(key)} onFocus={() => setOn(key)} />}>
              <i data-bar={key} ref={(el) => { fills.current[key] = el }} style={barStyle(bars[key])} />
            </TooltipTrigger>
            <span className="fv"><Flow data-num={key} fmt="num" value={vals[key]} animated={live} /></span><span className="fp"><Flow data-num={key} fmt="pct" value={vals[key] / n.posts} animated={live} /></span></div>
        ))}
        <TooltipContent<Key> className="dc-tip fn-tip" side="top" align="end" sideOffset={8} collisionPadding={8} anchor={fillAnchor}>
          {({ payload }) => (payload === undefined ? null : <>
            <b>{t(ROWS.find((r) => r[1] === payload)![0])} <em>{num(counts[payload])}</em></b><span>{lineTwo(payload)}</span>
          </>)}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
