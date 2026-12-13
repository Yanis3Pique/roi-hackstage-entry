import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Button } from '@ui-sdk/react/button'
import * as D from '../data.ts'
import { Cover } from '../components/Cover.tsx'
import { GigSteps } from '../components/GigSteps.tsx'
import { Icon } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { date, t, tr } from '../i18n.ts'
import { bindSheetDrag } from '../motion/sheet-drag.ts'
import { store } from '../store.ts'
import { addDays, campaignView, dealOf, gigRowsOf, payoutDate, windowRange } from '../derive.ts'
import { toast } from '../toast.ts'

const SHEET_OUT_MS = 420
const CHECK_MS = 450
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
type Item = 'idle' | 'checking' | 'pass' | 'fail'

const mask = (iban: string) => { const c = iban.replace(/\s+/g, ''); return c.length > 8 ? `${c.slice(0, 4)} •••• ${c.slice(-4)}` : iban }

export function GigSheet() {
  useLang()
  const o = useStore((s) => s.overlay)
  const want = o?.kind === 'gig' ? o.id : null
  const [id, setId] = useState<string | null>(want)
  const [open, setOpen] = useState(false)
  const layerRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (want) { setId(want); return }
    setOpen(false)
    if (reduced()) { setId(null); return }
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
  return (
    <div ref={layerRef} className={`sheet-layer tinted${open ? ' is-open' : ''}`} style={{ '--h': D.campaignById[id].hue } as CSSProperties}>
      <div className="sheet-back" data-act="close-overlay" onClick={() => store.setOverlay(null)} />
      <section className="sheet is-gig" role="dialog" aria-modal="true" aria-label={D.campaignById[id].brand}>
        <div className="sheet-grab" data-grab><i /></div>
        <GigBody id={id} key={id} />
      </section>
    </div>
  )
}

function GigBody({ id }: { id: string }) {
  const s = useStore((x) => x)
  const raw = D.campaignById[id]
  const c = campaignView(s, raw)
  const g = s.gigs.find((x) => x.id === id)
  const row = gigRowsOf(s).find((r) => r.id === id && r.mine)
  const [phase, setPhase] = useState<'idle' | 'checking' | 'done'>(g && g.stage !== 'todo' ? 'done' : 'idle')
  const [items, setItems] = useState<Item[]>(() => c.asks.map(() => (g && g.stage !== 'todo' ? 'pass' : 'idle')))
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const [url, setUrl] = useState('')
  const [bank, setBank] = useState(() => s.payout ?? { name: D.creatorById[D.ME].name, iban: 'RO49 AAAA 1B31 0075 9384 0000' })

  if (!g || !row) return null
  const d = dealOf(s, c, g.posts)
  const stage = g.stage ?? 'todo'
  const failedOnce = items.includes('fail')
  const ok = phase === 'done' && !failedOnce

  const upload = () => {
    timers.current.forEach(clearTimeout)
    const willPass = g.tries >= 1
    setPhase('checking')
    setItems(c.asks.map(() => 'checking'))
    const finish = () => { store.runCheck(id); setPhase('done') }
    if (reduced()) { setItems(c.asks.map((_, i) => (i === 0 && !willPass ? 'fail' : 'pass'))); finish(); return }
    c.asks.forEach((_, i) => {
      timers.current.push(setTimeout(() => {
        setItems((prev) => prev.map((x, j) => (j === i ? (i === 0 && !willPass ? 'fail' : 'pass') : x)))
        if (i === c.asks.length - 1) finish()
      }, CHECK_MS * (i + 1)))
    })
  }

  const approveBy = date(addDays(c.due, 3))
  const payDate = date(payoutDate(row))
  const hasPayout = !!s.payout
  const showNotice = hasPayout && (stage === 'approved' || stage === 'posted' || stage === 'paid')
  const demoClip = D.contentById[D.creatorById[D.ME].contentIds[0]].img

  return (
    <>
      <div className="sheet-scroll">
        <div className="sheet-top"><Cover as="span" className="cv" cover={c.cover} brand={c.brand} /><div><small>{c.brand}</small><b>{tr(c.task)}</b></div>
          <Button className="btn btn-light icon-btn sheet-x" data-act="close-overlay" aria-label={t('close')} onClick={() => store.setOverlay(null)}><Icon name="x" size={15} strokeWidth={2.2} /></Button></div>
        <div className="confirm-net">{d.net}</div>
        <GigSteps status={stage} />
        {g.changes && stage === 'todo' && <p className="gig-note is-warn" data-testid="gig-changes"><Icon name="alert" size={14} strokeWidth={2.2} />{t('gigChanges')}</p>}

        <div className="tcard">
          <div className="state"><span className="ic"><Icon name="film" size={15} /></span><div><b>{t('dateContent')}</b><span>{date(c.due)}</span></div></div>
          <div className="state"><span className="ic"><Icon name="check" size={15} /></span><div><b>{t('dateApprove')}</b><span>{approveBy}</span></div></div>
          <div className="state"><span className="ic"><Icon name="calendar" size={15} /></span><div><b>{t('datePost')}</b><span>{d.own && c.window ? windowRange(c.window) : t('dateBrandPosts')}</span></div></div>
        </div>

        <div className="gig-sec">{t('secMust')}</div>
        <ul className="gig-checks">
          {c.asks.map((a, i) => (
            <li key={i} className={`gc is-${items[i]}`} data-check={i} data-state={items[i]}>
              <span className="gc-ic" aria-hidden="true">
                {items[i] === 'pass' ? <Icon name="check" size={14} strokeWidth={2.6} /> : items[i] === 'fail' ? <Icon name="x" size={14} strokeWidth={2.6} /> : items[i] === 'checking' ? <span className="gc-spin" /> : null}
              </span>
              <span><span className="gc-t">{tr(a)}</span>{items[i] === 'fail' && i === 0 ? <span className="gc-fix" data-testid="gig-fix">{tr(c.fix)}</span> : null}</span>
            </li>
          ))}
        </ul>

        {(stage === 'todo' || stage === 'checked') && (
          <div className="gig-up">
            {phase !== 'idle' && <img className="gig-thumb" src={demoClip} alt="" draggable={false} />}
            {phase === 'checking' && <p className="gig-note" role="status">{t('gigChecking')}</p>}
            {phase === 'done' && failedOnce && <p className="gig-note is-warn" role="status"><Icon name="alert" size={14} strokeWidth={2.2} />{t('gigFailed')}</p>}
            {ok && <p className="gig-note is-ok" role="status"><Icon name="check" size={14} strokeWidth={2.4} />{t('gigPassed')}</p>}
          </div>
        )}

        {stage === 'review' && <p className="gig-note" role="status"><Icon name="eye" size={14} strokeWidth={2.2} />{t('gigInReview', { date: approveBy })}</p>}

        {stage === 'approved' && d.own && (
          <div className="gig-post">
            <b>{t('postIt', { range: c.window ? windowRange(c.window) : '' })}</b>
            <label className="gig-label" htmlFor="post-url">{t('postLink')}</label>
            <input id="post-url" className="input" inputMode="url" placeholder="https://www.tiktok.com/@ioana.filmeaza/video/..." value={url} onChange={(e) => setUrl(e.target.value)} data-act="post-url" />
          </div>
        )}
        {stage === 'approved' && !d.own && <p className="gig-note is-ok"><Icon name="check" size={14} strokeWidth={2.4} />{t('brandPostsThis')}</p>}

        {(stage === 'approved' || stage === 'posted') && !hasPayout && (
          <div className="gig-pay" data-testid="payout-form">
            <b>{t('payoutDetails')}</b><span className="gig-sub">{t('payoutDetailsSub')}</span>
            <label className="gig-label" htmlFor="pay-name">{t('payoutName')}</label>
            <input id="pay-name" className="input" value={bank.name} onChange={(e) => setBank({ ...bank, name: e.target.value })} />
            <label className="gig-label" htmlFor="pay-iban">{t('payoutIban')}</label>
            <input id="pay-iban" className="input" value={bank.iban} onChange={(e) => setBank({ ...bank, iban: e.target.value })} data-act="pay-iban" />
          </div>
        )}

        {showNotice && (
          <section className="tcard payout-notice" data-testid="payout-notice">
            <div className="head">{t(stage === 'paid' ? 'payoutPaid' : 'payoutTitle')}</div>
            <div className="state"><span className="ic"><Icon name="wallet" size={15} /></span><div><b>{d.net}</b><span>{d.trigger}</span></div></div>
            <div className="state"><span className="ic"><Icon name="calendar" size={15} /></span><div><b>{t(stage === 'paid' ? 'payoutOn' : 'payoutDate', { date: payDate })}</b></div></div>
            <div className="state"><span className="ic"><Icon name="shield" size={15} /></span><div><b>{t('payoutTo', { account: mask(s.payout!.iban) })}</b><span>{d.roi}</span></div></div>
          </section>
        )}
      </div>

      <div className="sheet-foot">
        {(stage === 'todo' || stage === 'checked') && (
          <>
            <Button className="btn btn-tint-light" data-act="gig-upload" disabled={phase === 'checking'} onClick={upload}><Icon name="film" size={16} />{t(phase === 'idle' ? 'gigUpload' : 'gigUploadAgain')}</Button>
            <Button className="btn btn-tint" data-act="gig-send" disabled={!ok || stage !== 'checked'} onClick={() => { store.sendGig(id); toast(t('gigSentToast')); store.setOverlay(null) }}><Icon name="send" size={16} />{t('gigSend')}</Button>
          </>
        )}
        {stage === 'review' && <Button className="btn btn-tint-light" data-act="close-overlay" onClick={() => store.setOverlay(null)}>{t('close')}</Button>}
        {(stage === 'approved' || stage === 'posted') && !hasPayout && (
          <Button className="btn btn-tint" data-act="pay-save" onClick={() => store.savePayout(bank)}>{t('payoutSave')}</Button>
        )}
        {stage === 'approved' && d.own && hasPayout && (
          <Button className="btn btn-tint" data-act="post-add" disabled={!/^https?:\/\/\S+/.test(url.trim())} onClick={() => { store.addPostLink(id, url.trim()); toast(t('postedToast')) }}><Icon name="check" size={16} />{t('postAdd')}</Button>
        )}
        {hasPayout && (stage === 'posted' || (stage === 'approved' && !d.own)) && (
          <Button className="btn btn-tint-light" data-act="gig-payday" onClick={() => store.payoutDay(id)}><Icon name="rotate" size={16} />{t('gigPayday')}</Button>
        )}
        {stage === 'paid' && <Button className="btn btn-tint-light" data-act="close-overlay" onClick={() => store.setOverlay(null)}>{t('close')}</Button>}
      </div>
    </>
  )
}
