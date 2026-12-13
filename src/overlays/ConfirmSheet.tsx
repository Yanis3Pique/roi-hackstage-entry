import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Button } from '@ui-sdk/react/button'
import * as D from '../data.ts'
import { Cover } from '../components/Cover.tsx'
import { Icon } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { t, tr } from '../i18n.ts'
import { bindSheetDrag } from '../motion/sheet-drag.ts'
import { store } from '../store.ts'
import { campaignView, dealOf } from '../derive.ts'

const SHEET_OUT_MS = 420

export function ConfirmSheet() {
  useLang()
  const o = useStore((s) => s.overlay)
  const want = o?.kind === 'confirm' ? o.id : null
  const [id, setId] = useState<string | null>(want)
  const [open, setOpen] = useState(false)
  const layerRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (want) { setId(want); return }
    setOpen(false)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setId(null); return }
    const timer = setTimeout(() => setId(null), SHEET_OUT_MS)
    return () => clearTimeout(timer)
  }, [want])
  useLayoutEffect(() => {
    if (id !== null && want !== null && layerRef.current) { void layerRef.current.offsetWidth; setOpen(true) }
  }, [id, want])

  const mounted = id !== null
  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    return bindSheetDrag(layer, () => store.setOverlay(null))
  }, [mounted])

  if (id === null) return null
  const s = store.get()
  const c = campaignView(s, D.campaignById[id])
  const d = dealOf(s, c)
  const isAgency = s.creatorPersona === 'agency'
  return (
    <div ref={layerRef} className={`sheet-layer tinted${open ? ' is-open' : ''}`} style={{ '--h': c.hue } as CSSProperties}>
      <div className="sheet-back" data-act="close-overlay" onClick={() => store.setOverlay(null)} />
      <section className="sheet is-confirm" role="dialog" aria-modal="true" aria-label={t('confirmTitle', { brand: c.brand })}>
        <div className="sheet-grab" data-grab><i /></div>
        <div className="sheet-scroll">
          <div className="sheet-top"><Cover as="span" className="cv" cover={c.cover} brand={c.brand} /><div><small>{c.brand}</small><b>{tr(c.task)}</b></div>
            <Button className="btn btn-light icon-btn sheet-x" data-act="close-overlay" aria-label={t('close')} onClick={() => store.setOverlay(null)}><Icon name="x" size={15} strokeWidth={2.2} /></Button></div>
          <div className="confirm-net">{d.net}</div>
          {d.held ? <div className="confirm-held">{d.held}</div> : null}
          <div className="tcard">
            <div className="state"><span className="ic"><Icon name="film" size={15} /></span><div><b>{d.line}</b><span>{[d.window, d.ads].filter(Boolean).join(' · ')}</span></div></div>
            <div className="state"><span className="ic"><Icon name="wallet" size={15} /></span><div><b>{d.trigger}</b><span>{c.perk ? tr(c.perk) : d.collab}</span></div></div>
            <div className="state"><span className="ic"><Icon name="shield" size={15} /></span><div><b>{d.roi}</b></div></div>
          </div>
        </div>
        <div className="sheet-foot">
          <Button className="btn btn-tint-light" data-act="confirm-later" onClick={() => store.setOverlay(null)}>{t('confirmLater')}</Button>
          <Button className="btn btn-tint" data-act="confirm-apply" onClick={() => store.applyGig(id)}><Icon name="heart" size={16} strokeWidth={2} />{t(isAgency ? 'applyRoster' : 'apply')}</Button>
        </div>
      </section>
    </div>
  )
}
