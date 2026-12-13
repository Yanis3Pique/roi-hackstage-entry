import { Tooltip, TooltipArrow, TooltipContent, createTooltipController } from '@ui-sdk/react/tooltip'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import * as D from '../data.ts'
import { campaignNumbers, dayIso } from '../derive.ts'
import { useLang, useStore } from '../hooks.ts'
import { compact, date, t } from '../i18n.ts'
import { store } from '../store.ts'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const LABELS = [0, 5, 11, 17]
const GROW_DONE_MS = 600 + 17 * 24 + 80

export function DailyChart() {
  useLang()
  const s = useStore((x) => x)
  const n = campaignNumbers(s)
  const series = D.dailySeries(n.baseDelivered)
  const last = series.length - 1
  const top = Math.max(2, Math.ceil(Math.max(...series) / 2) * 2)

  const [ctl] = useState(() => createTooltipController<number>())
  const [active, setActive] = useState<number | null>(null)
  const activeRef = useRef<number | null>(null)
  const cur = useRef(last)
  const plot = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const bars = useRef<(HTMLElement | null)[]>([])

  const [phase, setPhase] = useState<'wait' | 'grow' | 'live'>(() => (!store.get().dashboard.started && !reduced() ? 'wait' : 'live'))
  useEffect(() => {
    if (phase !== 'wait') return
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); setPhase('grow') } }, { threshold: 0.35 })
    io.observe(root.current!)
    return () => io.disconnect()
  }, [phase])
  useEffect(() => {
    if (phase !== 'grow') return
    const id = setTimeout(() => setPhase('live'), GROW_DONE_MS)
    return () => clearTimeout(id)
  }, [phase])

  const show = (i: number) => {
    const day = Math.max(0, Math.min(last, i))
    if (activeRef.current === day) return
    activeRef.current = day
    cur.current = day
    setActive(day)
    const el = bars.current[day]
    if (el) ctl.open({ anchor: el, payload: day })
  }
  const hide = () => {
    if (activeRef.current === null) return
    activeRef.current = null
    setActive(null)
    ctl.close()
  }

  useEffect(() => {
    if (active === null) return
    const ac = new AbortController()
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) hide() }
    document.addEventListener('pointerdown', away, { signal: ac.signal })
    addEventListener('scroll', hide, { signal: ac.signal, passive: true })
    return () => ac.abort()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active === null])

  const dayAt = (e: PointerEvent) => {
    const r = plot.current!.getBoundingClientRect()
    return Math.floor(((e.clientX - r.left) / r.width) * series.length)
  }
  const onPointerDown = (e: PointerEvent) => { if (e.pointerType !== 'mouse') show(dayAt(e)) }
  const onPointerMove = (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.buttons || e.pointerType === 'touch') show(dayAt(e)) }
  const onPointerLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') hide() }
  const onKeyDown = (e: KeyboardEvent) => {
    const at = cur.current
    const to = e.key === 'ArrowLeft' ? at - 1 : e.key === 'ArrowRight' ? at + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last
      : e.key === 'PageUp' ? at - 7 : e.key === 'PageDown' ? at + 7 : null
    if (e.key === 'Escape') { hide(); return }
    if (to === null) return
    e.preventDefault()
    show(to)
  }

  const label = (i: number) => (i === last ? t('chartToday') : date(dayIso(i)))
  const shown = active ?? cur.current
  const armed = phase === 'wait'
  const gridAt = [0, 0.5, 1]
  return (
    <div ref={root} className={`dchart${phase === 'grow' ? ' is-growing' : ''}`}>
      <div className="dc-body">
        <div className="dc-axis" aria-hidden="true">{gridAt.map((f) => <span key={f} style={{ bottom: `${f * 100}%` }}>{compact(top * f)}</span>)}</div>
        <div className="dc-grid" aria-hidden="true">{gridAt.map((f) => <i key={f} style={{ bottom: `${f * 100}%` }} />)}</div>
        <div ref={plot} className="dc-plot" role="slider" tabIndex={0} aria-label={t('chartTitle')} aria-orientation="horizontal"
          aria-valuemin={1} aria-valuemax={series.length} aria-valuenow={shown + 1} aria-valuetext={`${label(shown)}: ${t('postsN', { n: series[shown] })}`}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}
          onFocus={() => { if (active === null && !plot.current!.matches(':active')) show(last) }} onBlur={hide} onKeyDown={onKeyDown}>
          {series.map((v, i) => (
            <div className="dc-col" key={dayIso(i)} data-day={i + 1} style={{ '--i': i } as CSSProperties}>
              <i ref={(el) => { bars.current[i] = el }} className={`dc-bar${i === last ? ' is-today' : ''}${active === i ? ' is-active' : ''}`} style={{ '--v': armed ? 0 : v / top } as CSSProperties} />
            </div>
          ))}
        </div>
      </div>
      <div className="dc-dates" aria-hidden="true">{LABELS.map((i) => <span key={i} style={{ left: `${((i + 0.5) / series.length) * 100}%` }}>{label(i)}</span>)}</div>
      <Tooltip controller={ctl} onOpenChange={(open) => { if (!open) { activeRef.current = null; setActive(null) } }}>
        <TooltipContent<number> className="dc-tip" side="top" align="center" sideOffset={8} collisionPadding={8}>
          {({ payload }) => (payload === undefined ? null : <>
            <b>{t('postsN', { n: series[payload] ?? 0 })}</b><span>{label(payload)}</span><TooltipArrow className="dc-tip-arrow" />
          </>)}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
