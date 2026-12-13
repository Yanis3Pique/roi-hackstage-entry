import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import * as D from '../data.ts'
import { Flow } from '../components/Flow.tsx'
import { Icon } from '../icons.tsx'
import { Mascot } from '../components/Mascot.tsx'
import { useLang, useStore } from '../hooks.ts'
import { keyAllowed } from '../keys.ts'
import { go } from '../router.ts'
import { t, tr } from '../i18n.ts'
import { createDeck } from '../motion/deck.ts'
import type { Deck, Dir } from '../motion/deck.ts'
import { clipCard, styleEmpty } from '../motion/cards.ts'
import { watchEmpty } from '../motion/mascot-hop.ts'
import { store } from '../store.ts'
import { shortlistStats, weightsOf } from '../derive.ts'
import { campaignRequest, rankSamples, samplePreferences } from '../matching.ts'
import { connect, submitVote } from '../backend.ts'
import { toast } from '../toast.ts'
import { summaryText } from './summary.ts'

const PICKS_NEEDED = D.PICKS_NEEDED

function AiPanel({ busy }: { busy: boolean }) {
  const swipes = useStore((s) => s.swipes)
  const n = swipes.length
  const [editing, setEditing] = useState(false)
  useEffect(() => { setEditing(false) }, [n])
  const session = useStore(s => s.session)
  const state = store.get()
  const w = weightsOf(state)
  const before = session ? session.previous : n > 1 ? samplePreferences(swipes.slice(0, -1)) : null
  const top = n ? shortlistStats(state).all[0] : null
  const available = session && !session.sample ? Object.keys(session.media).length : D.deck.length
  const target = Math.min(available, PICKS_NEEDED)
  const ready = n >= target || !!(n && session && session.nextClipId === null)
  const final = ready && !editing
  return (
    <section className="card ai" id="ai" aria-live="polite">
      <div className="ai-head"><h2 className="card-title">{t('aiTitle')}</h2><span className="meta tnum" id="ai-after">{!n ? t('clipOf', { n: 1, total: target }) : ready ? t('aiAfter', { n }) : t('clipOf', { n: n + 1, total: target })}</span></div>
      <div className="ai-summary-slot">
        <p className={`ai-summary${n ? '' : ' is-empty'}`} id="ai-summary">{n ? summaryText(w) : t('aiEmpty')}</p>
      </div>
      <div className="traits">{D.TRAITS.map((k) => {
        const v = w[k]
        const moved = !before ? n > 0 : Math.abs(v - before[k]) >= 0.015
        const bar: CSSProperties = { left: v < 0 ? '0' : '50%', transformOrigin: v < 0 ? '100% 50%' : '0 50%', transform: `scaleX(${Math.abs(v).toFixed(3)})`, ...(moved ? null : { transition: 'none' }) }
        return (
          <div className="trait" key={k}><span className="tl">{t(`t_${k}`)}</span><span className="track"><i data-trait={k} data-moved={moved || undefined} className={v < 0 ? 'neg' : undefined} style={bar} /></span>
            <span className="tv"><Flow data-tv={k} fmt="signed" value={Math.round(v * 100)} animated={moved} /></span></div>
        )
      })}</div>
      <div className="ai-count">
        <div className="big"><Flow fmt="num" value={n} id="ai-n" /><span className="meta"> / {Math.max(n, target)}</span></div>
        <div className="ai-count-text">
          <div className="lbl">{busy ? t('mlWorking') : top ? t('topPick', { name: top.c.name }) : t('mlEmpty')}</div>
          <div className="hint">{session && !session.sample ? t('mlCatalog', { n: available, k: Object.keys(session.creators).length }) : t('slSource')}</div>
        </div>
      </div>
      <div className="ai-actions">
        {final ? (
          <>
            <p className="style-final"><b>{t('styleFinal')}.</b> {summaryText(w)}</p>
            <Button className="btn btn-light is-big" id="style-edit" data-act="style-edit" onClick={() => setEditing(true)}>{t('styleEdit')}</Button>
            <Button className="btn btn-primary" id="style-confirm" disabled={busy || !top} data-act="style-confirm"
              onClick={() => { store.addStyle(); toast(t('toastAdded')); go('#/brand/shortlist') }}><Icon name="check" size={15} strokeWidth={2.4} />{t('styleConfirm')} <Icon name="arrowRight" size={16} /></Button>
          </>
        ) : ready ? (
          <span className="need" id="ai-need">{t('aiAfter', { n })}</span>
        ) : (
          <span className="need" id="ai-need">{t('needMore', { n: target - n })}</span>
        )}
      </div>
    </section>
  )
}

export function StyleScreen() {
  const lang = useLang()
  const persona = useStore((s) => s.brandPersona)
  const swipesCount = useStore((s) => s.swipes.length)
  const hostRef = useRef<HTMLDivElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const deckRef = useRef<Deck | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [samples, setSamples] = useState(false)
  const [generation, setGeneration] = useState(0)
  const brief = useStore(s => s.brief)
  const session = useStore(s => s.session)
  const isEmpty = busy || error || (session ? !session.nextClipId : swipesCount >= D.deck.length)

  useEffect(() => {
    const ac = new AbortController()
    let deck: Deck | undefined
    let unwatch: (() => void) | undefined
    let pending = true
    const host = hostRef.current!
    const pendingVote = (value: boolean) => {
      pending = value
      setBusy(value)
      host.inert = value
    }
    const fail = () => {
      if (ac.signal.aborted) return
      setBusy(false)
      setError(true)
      host.inert = true
    }
    const play = () => {
      const video = host.querySelector<HTMLVideoElement>('.is-top video')
      if (video) {
        video.muted = true
        void video.play().catch(() => {})
      }
    }
    const commit = async (id: string, dir: Dir) => {
      if (pending) return
      const { session } = store.get()
      const swipe: D.Swipe = { id, verdict: dir === 'right' ? 'like' : dir === 'up' ? 'super' : 'pass' }
      try {
        pendingVote(true)
        const updated = session ? await submitVote(session, swipe, AbortSignal.any([ac.signal, AbortSignal.timeout(15000)])) : null
        if (ac.signal.aborted) return
        if (session !== store.get().session) { setGeneration(n => n + 1); return }
        store.commitSwipe(swipe, updated)
        const next = updated ? updated.nextClipId : rankSamples(campaignRequest(brief), store.get().swipes).nextClipId
        deck?.suggest(next)
        pendingVote(false)
        queueMicrotask(play)
      } catch { fail() }
    }
    const start = async () => {
      pendingVote(true)
      setError(false)
      const initial = store.get()
      let current = initial.session
      let picks = initial.swipes
      if (!samples && (!current || current.briefKey !== JSON.stringify(campaignRequest(brief)) || retry > 0)) {
        const signal = AbortSignal.any([ac.signal, AbortSignal.timeout(45000)])
        current = await connect(brief, signal)
        if (current) {
          const media = current.media
          picks = picks.filter(s => Object.hasOwn(media, s.id))
          for (const swipe of picks) current = await submitVote(current, swipe, signal)
        }
      }
      if (ac.signal.aborted) return
      if (current !== initial.session) {
        if (!current) picks = picks.filter(s => D.deck.includes(s.id))
        store.setSession(current, picks)
      }
      const source = current && !current.sample ? Object.keys(current.media) : D.deck
      const ids = source.filter(id => !picks.some(s => s.id === id))
      const next = current ? current.nextClipId : rankSamples(campaignRequest(brief), picks).nextClipId
      if (next) ids.sort((a, b) => Number(b === next) - Number(a === next))
      deck = createDeck({ host, ids: next ? ids : [], render: clipCard, allowUp: true, empty: styleEmpty, onCommit: commit,
        onTap: () => {
          const video = host.querySelector<HTMLVideoElement>('.is-top video')
          if (video) video.muted = !video.muted
        },
      })
      deckRef.current = deck
      unwatch = watchEmpty(wrapRef.current!, host)
      pendingVote(false)
      play()
    }
    void start().catch(fail)
    return () => { ac.abort(); unwatch?.(); deck?.stop(); deckRef.current = null }
  }, [lang, brief, retry, samples, generation])

  useEffect(() => {
    const ac = new AbortController()
    document.addEventListener('keydown', (e) => {
      if (!keyAllowed(e) || hostRef.current?.inert) return
      const dir = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up' } as Record<string, Dir>)[e.key]
      if (dir) { e.preventDefault(); deckRef.current?.swipe(dir) }
    }, { signal: ac.signal })
    return () => ac.abort()
  }, [])

  const onHostClick = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-act]')
    if (el?.dataset.act === 'restart-style') {
      store.restartStyle()
      setGeneration(n => n + 1)
    }
  }
  const swipe = (dir: Dir) => () => { if (!isEmpty) deckRef.current?.swipe(dir) }

  return (
    <div className="style-wrap">
      <div className="deck-col">
        <div className="deck-wrap has-mascot" ref={wrapRef}>
          <div className="deck style-deck" id="style-deck" aria-label={t('styleTitle')} ref={hostRef} onClick={onHostClick} />
          {error && <div className="deck-error" role="alert">
            <p>{t('mlOffline')}</p>
            <button type="button" className="btn btn-primary" onClick={() => setRetry(n => n + 1)}>{t('mlRetry')}</button>
            <button type="button" className="btn btn-light" onClick={() => {
              store.setSession(null, store.get().swipes.filter(s => D.deck.includes(s.id)))
              setSamples(true)
            }}>{t('sampleOnly')}</button>
          </div>}
          {busy && !session && <div className="deck-error" role="status">{t('mlWorking')}</div>}
          <Mascot className="m-deck" />
        </div>
        <div className="deck-actions">
          <Button className="btn btn-light is-big" data-act="swipe" data-dir="left" disabled={isEmpty} onClick={swipe('left')}><Icon name="x" size={16} strokeWidth={2.2} />{t('no')}</Button>
          <Button className="btn btn-light is-big" data-act="swipe" data-dir="up" disabled={isEmpty} onClick={swipe('up')}><Icon name="star" size={16} strokeWidth={2} />{t('super')}</Button>
          <Button className="btn btn-light is-big" data-act="swipe" data-dir="right" disabled={isEmpty} onClick={swipe('right')}><Icon name="heart" size={16} strokeWidth={2} />{t('yes')}</Button>
        </div>
        <div className="keys-hint"><span className="kbd"><Icon name="arrowLeft" size={12} strokeWidth={2} /></span><span className="kbd"><Icon name="arrowUp" size={12} strokeWidth={2} /></span><span className="kbd"><Icon name="arrowRight" size={12} strokeWidth={2} /></span>{t('keysHint')}</div>
      </div>
      <div className="panel-col">
        <div className="style-intro">
          <p className="eyebrow">{persona === 'agency' ? `${D.AGENCY_DEMAND_NAME} · ${tr(D.hero.name)}` : brief.title || tr(D.hero.name)}</p>
          <h1 className="h1">{t('styleTitle')}</h1>
          <p className="lede">{t('styleSub')}</p>
        </div>
        <AiPanel busy={busy || error} />
      </div>
    </div>
  )
}
