import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import * as D from '../data.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Cover } from '../components/Cover.tsx'
import { Icon } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { date, t } from '../i18n.ts'
import { go } from '../router.ts'
import { store } from '../store.ts'
import { activeCreator, campaignView, dealOf, myMatch, rosterMatch } from '../derive.ts'

const MATCH_OUT_MS = 240

export function MatchOverlay() {
  useLang()
  const o = useStore((s) => s.overlay)
  const persona = useStore((s) => s.creatorPersona)
  const want = o?.kind === 'match' ? o.id : null
  const [id, setId] = useState<string | null>(want)
  const [open, setOpen] = useState(false)
  const [exitKind, setExitKind] = useState<'keep' | 'see'>('keep')
  const layerRef = useRef<HTMLDivElement>(null)
  const seeRef = useRef<HTMLAnchorElement>(null)

  useLayoutEffect(() => {
    if (want) {
      setExitKind('keep')
      setId(want)
      return
    }
    setOpen(false)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setId(null); return }
    const timer = setTimeout(() => setId(null), MATCH_OUT_MS)
    return () => clearTimeout(timer)
  }, [want])

  useLayoutEffect(() => {
    if (id !== null && want !== null && layerRef.current) {
      void layerRef.current.offsetWidth
      setOpen(true)
      seeRef.current?.focus({ preventScroll: true })
    }
  }, [id, want])

  if (id === null) return null

  const s = store.get()
  const raw = D.campaignById[id]
  const c = campaignView(s, raw)
  const isAgency = persona === 'agency'
  const rm = isAgency ? rosterMatch(s, raw) : null
  const d = dealOf(s, c)
  const creator = activeCreator(s)

  const handleSee = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    setExitKind('see')
    store.setOverlay(null)
    go('#/creator/gigs')
  }

  const handleKeep = () => {
    setExitKind('keep')
    store.setOverlay(null)
  }

  return (
    <div
      ref={layerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-title"
      className={`match tinted${open ? ' is-open' : ''}${!open && exitKind === 'see' ? ' is-exit-see' : ''}`}
      style={{ '--h': c.hue } as CSSProperties}
    >
      <div className="match-inner">
        <div className="pair">
          {isAgency
            ? <span className="av agency-av" style={{ '--s': '112px' } as CSSProperties} aria-hidden="true">PT</span>
            : <Avatar c={creator} size={112} />}
          <Cover as="span" cover={c.cover} brand={c.brand} />
        </div>
        <h2 id="match-title">
          <span className="mask"><span>{t(isAgency ? 'matchTitleAgency' : 'matchTitle')}</span></span>
        </h2>
        <span className="why">
          {isAgency && rm
            ? t('matchReasonAgency', { n: rm.count, p: rm.topMatch, brand: c.brand })
            : t('matchReason', { p: myMatch(s, raw), brand: c.brand })}
        </span>
        <div className="res">
          <div className="state">
            <span className="ic"><Icon name="wallet" size={15} /></span>
            <div>
              <b>{d.net}</b>
              <span>{d.held ? `${d.held}. ${d.trigger}` : d.trigger}</span>
            </div>
          </div>
          <div className="state">
            <span className="ic"><Icon name="calendar" size={15} /></span>
            <div>
              <b>{t('matchDue', { date: date(c.due) })}</b>
              <span>{d.collab}</span>
            </div>
          </div>
          <div className="state">
            <span className="ic"><Icon name="shield" size={15} /></span>
            <div>
              <b>{d.roi}</b>
            </div>
          </div>
        </div>
        <a ref={seeRef} className="btn go" href="#/creator/gigs" id="match-see" onClick={handleSee}>
          {t('matchSee')} <Icon name="arrowRight" size={16} />
        </a>
        <button type="button" className="btn btn-link keep" data-act="close-overlay" onClick={handleKeep}>
          {t('matchKeep')}
        </button>
      </div>
    </div>
  )
}
