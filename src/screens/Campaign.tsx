import { ScrollArea, ScrollAreaContent, ScrollAreaViewport } from '@ui-sdk/react/scroll-area'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CSSProperties, MouseEvent } from 'react'
import * as D from '../data.ts'
import { Avatar, Heads } from '../components/Avatar.tsx'
import { FunnelRows } from '../components/FunnelRows.tsx'
import { DailyChart } from '../components/DailyChart.tsx'
import { Cover } from '../components/Cover.tsx'
import { Flow } from '../components/Flow.tsx'
import { Mascot } from '../components/Mascot.tsx'
import type { FlowFmt } from '../components/Flow.tsx'
import { Icon, PLATFORM } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { date, eur, t, tr } from '../i18n.ts'
import { store } from '../store.ts'
import type { State } from '../store.ts'
import { activeCreator, barRatios, campaignNumbers, dayIso } from '../derive.ts'
import { approveItem, closeChangeRequest, openChangeRequest, startCampaign } from '../motion/feed.ts'

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const platformsLine = (list: string[]) => list.map((p) => PLATFORM[p as keyof typeof PLATFORM][0]).join(', ')
const TONE: Record<string, string> = { paid: 'green', review: 'grey', shooting: 'amber', changes: 'red', invited: 'grey', reserved: 'brand' }

const barStyle = (r: number): CSSProperties => ({ transform: `scaleX(${clamp01(r).toFixed(4)})` })

type Phase = 'zero' | 'spin' | 'live'

function Later() {
  const [on, setOn] = useState(() => !store.get().laterShown)
  const [out, setOut] = useState(false)
  useEffect(() => {
    if (!on) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const fade = setTimeout(() => setOut(true), reduce ? 700 : 1500)
    const gone = setTimeout(() => { setOn(false); store.markLater() }, reduce ? 800 : 1900)
    return () => { clearTimeout(fade); clearTimeout(gone) }
  }, [on])
  if (!on) return null
  return createPortal(
    <div className={`later${out ? ' is-out' : ''}`} role="status" data-testid="later">
      <div className="later-in"><span className="later-n">{D.hero.today}</span><span className="later-t">{t('laterTitle')}</span></div>
    </div>,
    document.body,
  )
}

export function Campaign() {
  const lang = useLang()
  const s = useStore((x) => x) as State
  const [phase, setPhase] = useState<Phase>(() => (!store.get().dashboard.started && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'zero' : 'live'))
  const viewRef = useRef<HTMLDivElement>(null)

  useEffect(() => startCampaign(viewRef.current!, { onSpin: () => setPhase((p) => (p === 'zero' ? 'spin' : p)), onRolled: () => setPhase('live') }), [lang])

  const onFeedClick = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-act]')
    const id = el?.dataset.id
    if (!el || !id) return
    if (el.dataset.act === 'approve') approveItem(id, 'approved')
    else if (el.dataset.act === 'changes') openChangeRequest(id)
    else if (el.dataset.act === 'changes-send') approveItem(id, 'changes')
    else if (el.dataset.act === 'changes-cancel') closeChangeRequest(id)
  }

  const h = D.hero, n = campaignNumbers(s), c = D.campaignById[h.id]
  const ratio = barRatios(n)
  const live = phase !== 'zero'
  const raw: Record<string, number> = { ...n, acceptedMore: Math.max(0, n.accepted - 4) }
  const vals: Record<string, number> = live ? raw : Object.fromEntries(Object.keys(raw).map((k) => [k, 0]))
  const bars = phase === 'live' ? ratio : { delivered: 0, left: 0, claimed: 0, approved: 0, live: 0 }
  const mine = s.gigs.find(g => g.id === h.id)
  const meActive = activeCreator(s)
  const ids = s.sentIds.length ? s.sentIds : D.campaignRoster.slice(0, n.invited)
  const roster = (mine ? [meActive.id, ...ids.filter(id => id !== meActive.id)] : ids)
    .slice(0, n.invited)
    .map((id, i) => {
      const c = s.session?.creators[id] ?? D.creatorById[id]
      const item = s.dashboard.feed.find(it => it.creatorId === id)
      const status = item ? (item.status === 'pending' ? 'review' : item.status === 'changes' ? 'changes' : 'paid')
        : mine && id === meActive.id ? 'reserved' : i < n.accepted ? 'shooting' : 'invited'
      return { creatorId: id, c, status, reserved: s.brief.perCreator, delivered: item?.posts ?? 0 }
    }).filter(row => row.c)
  const stat = (k: string, key: string, fmt: FlowFmt, of: string, bar?: string, extra?: React.ReactNode) => (
    <div className="stat"><div className="k">{t(k)}</div><div className="v"><Flow data-num={key} fmt={fmt} value={vals[key]} animated={live} /></div><div className="of">{of}</div>
      {bar && <div className="bar6"><i data-bar={bar} style={barStyle(bars[bar])} /></div>}{extra}</div>
  )
  return (
    <div className="page is-wide" ref={viewRef}>
      <Later />
      <div className="camp-head">
        <Cover className="cover" cover={c.cover} brand={c.brand} />
        <div>
          <p className="eyebrow">{s.brandPersona === 'agency' ? t('agencyManaging', { agency: D.AGENCY_DEMAND_NAME, brand: h.brand }) : h.brand}</p>
          <h1 className="h1">{s.brief.title || tr(h.name)}</h1>
          <div className="meta-row"><span className="pill green live">{t('live')}</span><span className="meta tnum">{t('dayOf', { d: h.today, total: h.days })}</span><span className="pill grey">{t('fastForward')}</span><span className="meta">{eur(s.brief.price)} {t('perPost')} · {platformsLine(s.brief.platforms)}</span></div>
        </div>
      </div>
      <section className="card stats">
        {stat('tDelivered', 'delivered', 'num', t('ofN', { n: n.posts }), 'delivered')}
        {stat('tBudgetLeft', 'left', 'eur', t('ofN', { n: eur(n.budget) }), 'left')}
        {stat('tCreators', 'accepted', 'num', t('ofInvited', { n: n.invited }), undefined,
          <div className="heads-row" style={{ display: 'flex', alignItems: 'center' }}><Heads list={roster.slice(0, Math.min(4, n.accepted)).map(r => r.c)} />{n.accepted > 4 && <b className="count"><Flow data-num="acceptedMore" fmt="plus" value={vals.acceptedMore} animated={live} /></b>}</div>)}
        {stat('tViews', 'views', 'compact', t('viewsNote', { n: h.avgViewsPerPost }))}
      </section>
      <div className="camp-grid">
        <div className="camp-main">
          <section className="card panel"><div className="card-head"><h2 className="card-title">{t('funnelTitle')}</h2><span className="meta tnum">{t('ofN', { n: n.posts })}</span></div>
            <FunnelRows n={n} ratio={ratio} bars={bars} vals={vals} live={live} /></section>
          <section className="card panel chart"><div className="card-head"><h2 className="card-title">{t('chartTitle')}</h2><span className="meta">{date(h.start)} · {date(dayIso(h.today - 1))}</span></div><DailyChart /></section>
          <section className="card panel"><div className="card-head"><h2 className="card-title">{t('rosterTitle')}</h2><span className="meta tnum">{t('aOfB', { a: n.accepted, b: n.invited })}</span></div>
            <ScrollArea className="table-scroll"><ScrollAreaViewport><ScrollAreaContent>
              <table className="table"><thead><tr><th>{t('creator')}</th><th>{t('colStatus')}</th><th>{t('colPosts')}</th><th>{t('colPaid')}</th></tr></thead><tbody>
                {roster.map((r) => (
                  <tr key={`${r.creatorId}-${r.status}`}>
                    <td>
                      <span className="who">
                        <Avatar c={r.c} size={24} />
                        <b>{r.c.name}</b>
                        <span>@{r.c.handle}</span>
                        {r.c.agency && <span className="pill agency-pill">{r.c.agency}</span>}
                      </span>
                    </td>
                    <td><span className={`pill ${TONE[r.status]}`}>{t(`st_${r.status}`)}</span></td>
                    <td>{t('aOfB', { a: r.delivered, b: r.reserved })}</td>
                    <td>{eur(r.status === 'paid' ? r.delivered * s.brief.price : 0)}</td>
                  </tr>
                ))}
              </tbody></table>
            </ScrollAreaContent></ScrollAreaViewport></ScrollArea></section>
        </div>
        <section className="card feed-card has-mascot"><Mascot className="m-feed" /><div className="card-head"><h2 className="card-title">{t('feedTitle')}</h2><span className="feed-head-r"><button type="button" className="feed-more" id="feed-more" hidden /><span className="pill green live">{t('live')}</span></span></div>
          <ul className="feed" id="feed" onClick={onFeedClick} /></section>
      </div>
    </div>
  )
}
