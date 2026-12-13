import { useEffect, useRef } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import { useArt, useLang, useStore } from '../hooks.ts'
import { keyAllowed } from '../keys.ts'
import { ConfirmSheet } from '../overlays/ConfirmSheet.tsx'
import { GigSheet } from '../overlays/GigSheet.tsx'
import { Onboard } from './Onboard.tsx'
import { GigSteps } from '../components/GigSteps.tsx'
import { MatchOverlay } from '../overlays/MatchOverlay.tsx'
import { createDeck } from '../motion/deck.ts'
import type { Deck, Dir } from '../motion/deck.ts'
import { campaignCard, feedEmpty, flipCard } from '../motion/cards.ts'
import { store } from '../store.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Cover } from '../components/Cover.tsx'
import { Flow } from '../components/Flow.tsx'
import { Icon, iconSvg } from '../icons.tsx'
import { Button } from '@ui-sdk/react/button'
import * as D from '../data.ts'
import type { CreatorPersona } from '../data.ts'
import { date, eur, month, num, t, tr } from '../i18n.ts'
import { activeCreator, addDays, byUrgency, campaignView, dealOf, feedIdsOf, gigGroup, gigRowsOf, GROUPS, myMatch, onboardingOf, payoutDate, rosterMatch } from '../derive.ts'
import type { GigRow } from '../derive.ts'

const StatusIcons = () => (
  <>
    <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
    <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true"><path d="M8 2.4c2.3 0 4.4.9 6 2.4l1.3-1.4A10.6 10.6 0 0 0 8 .4 10.6 10.6 0 0 0 .7 3.4L2 4.8a8.6 8.6 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.3-1.4A7 7 0 0 0 8 4a7 7 0 0 0-4.7 1.9l1.3 1.4C5.5 6.5 6.7 6 8 6Zm0 3.4L6 11.6h4z" /></svg>
    <svg width="26" height="12" viewBox="0 0 26 12" fill="none" aria-hidden="true"><rect x=".5" y=".5" width="22" height="11" rx="3.5" stroke="currentColor" opacity=".4" /><rect x="2" y="2" width="17" height="8" rx="2" fill="currentColor" /><path d="M24 4v4c.8-.3 1.3-1 1.3-2S24.8 4.3 24 4Z" fill="currentColor" opacity=".4" /></svg>
  </>
)

const PERSONAS: ReadonlyArray<readonly [CreatorPersona, string, string]> = [
  ['micro', 'cpMicro', 'cpMicroRange'],
  ['medium', 'cpMedium', 'cpMediumRange'],
  ['agency', 'cpAgency', 'cpAgencyRange'],
]

function PersonaSwitcher({ persona, compact = false }: { persona: CreatorPersona; compact?: boolean }) {
  return (
    <div className={`persona-switch${compact ? ' is-compact' : ''}`} role="group" aria-label={t('cpLabel')}>
      {PERSONAS.map(([id, key, rangeKey]) => (
        <button
          key={id}
          type="button"
          className="persona-pill"
          aria-pressed={persona === id}
          data-act="creator-persona"
          data-persona={id}
          onClick={() => store.setCreatorPersona(id)}
        >
          <span>{t(key)}</span>
          <span className="persona-range">{t(rangeKey)}</span>
        </button>
      ))}
    </div>
  )
}

const TONE: Record<string, string> = { todo: 'amber', checked: 'amber', review: 'grey', approved: 'green', posted: 'green', paid: 'green' }
const stageLabel = (st: string) => t(st === 'todo' ? 'st_toShoot' : `st_${st}`)

function nextAction(g: GigRow): string {
  if (!g.mine) return g.status === 'approved' ? t('nextApproved', { date: date(g.due) }) : t('nextPaid', { date: date(g.due) })
  if (g.status === 'todo') return g.changes ? t('actFix') : t('actUpload', { n: g.posts, date: date(g.due) })
  if (g.status === 'checked') return t('actSend', { n: g.posts })
  if (g.status === 'review') return t('actWait', { date: date(addDays(g.due, 3)) })
  if (g.status === 'approved') return g.own ? t('actPost') : t('actPayout')
  if (g.status === 'posted') return t('actPayout')
  return t('nextPaid', { date: date(payoutDate(g)) })
}
const hasButton = (g: GigRow) => g.mine && g.status !== 'review' && g.status !== 'paid'

function Gigs({ active }: { active: boolean }) {
  const s = useStore((x) => x)
  const isAgency = s.creatorPersona === 'agency'
  const creator = activeCreator(s)
  const all = gigRowsOf(s)
  return (
    <div className={`phone-pane is-gigs${active ? ' is-active' : ''}`} aria-hidden={!active} inert={!active}>
      <div className="app-head">
        <div>
          <h2>{t(isAgency ? 'gigsTitleAgency' : 'gigsTitle')}</h2>
          <p>{isAgency ? `${D.AGENCY_TALENT_NAME} · ${D.pulseRoster.length}` : `@${creator.handle}`}</p>
        </div>
        {isAgency
          ? <span className="av agency-av" style={{ '--s': '36px' } as CSSProperties} aria-hidden="true">PT</span>
          : <Avatar c={creator} size={36} />}
      </div>
      <div className="app-body"><div className="app-scroll">
        {GROUPS.map((grp) => {
          const rows = all.filter((g) => gigGroup(g) === grp).sort(byUrgency)
          if (!rows.length) return null
          return (
            <div key={grp} className="gig-group" data-group={grp}>
              <div className="section-label">{t(`grp_${grp}`)}</div>
              {rows.map((g, idx) => (
                <section
                  key={`${g.id}-${g.status}`}
                  className={`card gig${g.isNew ? ' is-new' : ''}`}
                  style={g.isNew ? ({ '--gi': idx } as CSSProperties) : undefined}
                  data-gig={g.id}
                  data-status={g.status}
                >
                  <Cover as="span" className="cv" cover={g.cover} brand={g.brand} />
                  <div>
                    <div className="g1"><b>{g.brand}</b><span className={`pill ${TONE[g.status]}`}>{stageLabel(g.status)}</span></div>
                    <div className="g2">{tr(g.task)}</div>
                    <div className="g2 tnum">
                      {t('gigLine', { n: g.posts, total: eur(g.total) })}
                      {g.rosterCount ? <> · <span className="gig-roster">{t('gigRosterTag', { n: g.rosterCount })}</span></> : null}
                    </div>
                    <GigSteps status={g.status} />
                    {hasButton(g)
                      ? <Button className="btn btn-gig" data-act="gig-open" onClick={() => store.setOverlay({ kind: 'gig', id: g.id })}>{nextAction(g)}<Icon name="next" size={16} strokeWidth={2} /></Button>
                      : <div className="g3"><Icon name="next" size={14} strokeWidth={2} /><span>{nextAction(g)}</span></div>}
                  </div>
                </section>
              ))}
            </div>
          )
        })}
      </div></div>
    </div>
  )
}

function ShortlistPane({ active }: { active: boolean }) {
  const s = useStore((x) => x)
  const isAgency = s.creatorPersona === 'agency'
  const ids = s.creatorDeck.filter((x) => x.verdict === 'later').map((x) => x.id).reverse()
  return (
    <div className={`phone-pane is-shortlist${active ? ' is-active' : ''}`} aria-hidden={!active} inert={!active}>
      <div className="app-head">
        <div><h2>{t('slPhoneTitle')}</h2><p>{t('slPhoneSub')}</p></div>
      </div>
      <div className="app-body"><div className="app-scroll">
        {ids.length === 0 && <div className="pane-empty">{t('slPhoneEmpty')}</div>}
        {ids.map((id) => {
          const c = campaignView(s, D.campaignById[id])
          const d = dealOf(s, c)
          return (
            <section key={id} className="card gig sl-item" data-shortlist={id}>
              <Cover as="span" className="cv" cover={c.cover} brand={c.brand} />
              <div>
                <div className="g1"><b>{c.brand}</b><b className="tnum">{d.net}</b></div>
                <div className="g2">{d.line}</div>
                <div className="g3 sl-foot">
                  <span>{t('applyBy', { date: date(c.applyBy) })}</span>
                  <Button className="btn btn-apply-sm" data-act="shortlist-apply" onClick={() => store.applyGig(id)}>{t(isAgency ? 'applyRoster' : 'apply')}</Button>
                </div>
              </div>
            </section>
          )
        })}
      </div></div>
    </div>
  )
}

function Earnings({ active }: { active: boolean }) {
  const s = useStore((x) => x)
  const isAgency = s.creatorPersona === 'agency'
  const all = gigRowsOf(s)
  const sum = (st: string[]) => all.filter((g) => st.includes(g.status)).reduce((a, g) => a + g.total, 0)
  return (
    <div className={`phone-pane is-earnings${active ? ' is-active' : ''}`} aria-hidden={!active} inert={!active}>
      <div className="app-head"><div><h2>{t('earnTitle')}</h2><p>{t(isAgency ? 'earnedInAgency' : 'earnedIn', { month: month(D.TODAY) })}</p></div></div>
      <div className="app-body"><div className="app-scroll">
        <section className="card earn">
          <div className="label">{t(isAgency ? 'earnedTotalAgency' : 'earnedTotal')}</div>
          <div className="v" data-testid="earn-total"><Flow fmt="eur" value={sum(['paid'])} animated={active} /></div>
          <div className="earn-split">
            <div><b data-testid="earn-paid"><Flow fmt="eur" value={sum(['paid'])} animated={active} /></b>{t('earnedPaid')}</div>
            <div><b data-testid="earn-coming"><Flow fmt="eur" value={sum(['approved', 'posted', 'review'])} animated={active} /></b>{t('earnedComing')}</div>
            <div><b data-testid="earn-held"><Flow fmt="eur" value={sum(['todo', 'checked'])} animated={active} /></b>{t('earnedHeld')}</div>
          </div>
        </section>
        {[...all].sort(byUrgency).map((g) => (
          <div key={`${g.id}-${g.status}`} className="earn-row" data-earn={g.id} data-status={g.status}>
            <b>{g.brand}</b><span className="tnum">{eur(g.total)} {t('dealNetWord')}</span><span className={`pill ${TONE[g.status]}`}>{stageLabel(g.status)}</span>
          </div>
        ))}
      </div></div>
    </div>
  )
}

export type PhoneTab = 'feed' | 'shortlist' | 'gigs' | 'earnings'

export function Phone({ tab }: { tab: PhoneTab }) {
  const lang = useLang()
  const art = useArt()
  const persona = useStore((s) => s.creatorPersona)
  const inviteAt = useStore(s => s.inviteAt)
  const feedKey = useStore((s) => feedIdsOf(s).join('|'))
  const remaining = useStore((s) => feedIdsOf(s).filter((id) => !s.creatorDeck.some((x) => x.id === id)).length)
  const canUndo = useStore((s) => s.lastSwipe !== null)
  const toShoot = useStore((s) => s.gigs.length)
  const later = useStore((s) => s.creatorDeck.filter((x) => x.verdict === 'later').length)
  const dark = useStore((s) => s.overlay?.kind === 'match')
  const onboarding = useStore((s) => onboardingOf(s))
  const dnaSig = useStore((s) => `${s.dna.clips.join()}|${JSON.stringify(s.dna.nudge)}`)
  const hostRef = useRef<HTMLDivElement>(null)
  const deckRef = useRef<Deck | null>(null)

  const isAgency = persona === 'agency'
  const creator = activeCreator({ creatorPersona: persona })
  const first = creator.name.split(' ')[0]
  const isEmpty = remaining === 0

  useEffect(() => {
    if (onboarding || !hostRef.current) return
    const ids = feedKey ? feedKey.split('|').filter((id) => !store.get().creatorDeck.some((x) => x.id === id)) : []
    const deck = createDeck({
      host: hostRef.current!, ids, render: campaignCard, empty: feedEmpty,
      onTap: (id) => flipCard(hostRef.current!.querySelector<HTMLElement>(`.slot[data-id="${id}"]`)),
      onCommit: (id, dir) => store.commitCreator(id, dir),
    })
    deckRef.current = deck
    return () => { deck.stop(); deckRef.current = null }
  }, [lang, art, feedKey, dnaSig, onboarding, inviteAt])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const s = store.get()
    const ag = persona === 'agency'
    host.querySelectorAll<HTMLElement>('.slot[data-id]').forEach((slot) => {
      const raw = D.campaignById[slot.dataset.id ?? '']
      if (!raw) return
      const matchEl = slot.querySelector<HTMLElement>('.cmatch')
      if (matchEl) {
        const line = ag
          ? (() => { const rm = rosterMatch(s, raw); return t('rosterMatchLine', { n: rm.count, p: rm.topMatch }) })()
          : t('yourMatch', { p: myMatch(s, raw) })
        matchEl.innerHTML = iconSvg('target', 14, 2) + line
      }
      const yesEl = slot.querySelector<HTMLElement>('.stamp.yes')
      if (yesEl) yesEl.textContent = ag ? t('applyRoster') : t('interested')
    })
  }, [persona, lang])

  useEffect(() => {
    if (tab !== 'feed') return
    const ac = new AbortController()
    document.addEventListener('keydown', (e) => {
      if (!keyAllowed(e) || store.get().overlay || onboardingOf(store.get())) return
      const dir = ({ ArrowLeft: 'left', ArrowRight: 'right' } as Record<string, Dir>)[e.key]
      if (dir) { e.preventDefault(); deckRef.current?.swipe(dir) }
      const top = deckRef.current?.top
      if (e.key === 'Enter' && top && document.activeElement === document.body) flipCard(hostRef.current!.querySelector<HTMLElement>(`.slot[data-id="${top}"]`))
    }, { signal: ac.signal })
    return () => ac.abort()
  }, [tab])

  const onHostClick = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-act]')
    if (el?.dataset.act === 'restart-feed') deckRef.current?.rewind(store.restartFeed())
  }
  const swipe = (dir: Dir) => () => { if (!isEmpty) deckRef.current?.swipe(dir) }
  const undo = () => {
    const last = store.undoCreator()
    if (last) deckRef.current?.restore(last.id, last.dir)
  }

  return (
    <div className="creator-stage">
      <div className="stage-note">
        <PersonaSwitcher persona={persona} />
        <p className="persona-def" data-testid="persona-def">
          {persona === 'micro'
            ? t('cpDefMicro', { name: creator.name, followers: num(creator.followers) })
            : persona === 'medium'
              ? t('cpDefMedium', { name: creator.name, followers: num(creator.followers) })
              : t('cpDefAgency', { n: D.pulseRoster.length })}
        </p>
        <b>{isAgency ? t('phoneNoteAgencyTitle', { agency: D.AGENCY_TALENT_NAME }) : t('phoneNoteTitle', { name: first })}</b>
        <p>{onboarding ? t('obStageNote', { name: first }) : t(isAgency ? 'phoneNoteAgency' : 'phoneNote')}</p>
        <div className="ai-sync-pill">
          <Icon name="magic" size={13} strokeWidth={2.2} />
          <span>{isAgency ? t('aiRosterChip', { n: D.pulseRoster.length }) : t('aiSyncChip')}</span>
        </div>
        <div className="keys-hint">
          <span className="kbd"><Icon name="arrowLeft" size={12} strokeWidth={2} /></span>
          <span className="kbd"><Icon name="arrowRight" size={12} strokeWidth={2} /></span>
          {t('keysHint')}
        </div>
      </div>

      <div className="phone-col">
        <div className="phone-persona-mobile">
          <PersonaSwitcher persona={persona} compact />
        </div>
        <div className="phone"><div className={`screen${dark ? ' is-dark' : ''}`} id="screen">
          <div className="island" />
          <div className="status"><span>9:41</span><span className="icons"><StatusIcons /></span></div>
          {!onboarding && <><div className="phone-panes" data-tab={tab}>
            <div className={`phone-pane is-feed${tab === 'feed' ? ' is-active' : ''}`} aria-hidden={tab !== 'feed'} inert={tab !== 'feed'}>
              <div className="app-head">
                <div>
                  <h2>{isAgency ? D.AGENCY_TALENT_NAME : t('hello', { name: first })}</h2>
                  <p>{t(isAgency ? 'feedSubAgency' : 'feedSub')}</p>
                </div>
                {isAgency
                  ? <span className="av agency-av" style={{ '--s': '36px' } as CSSProperties} aria-hidden="true">PT</span>
                  : <Avatar c={creator} size={36} />}
              </div>
              <div className="app-body"><div className="deck c-deck" id="c-deck" ref={hostRef} onClick={onHostClick} /></div>
              <div className="app-actions">
                <Button className="btn btn-pass" data-act="swipe" data-dir="left" disabled={isEmpty} onClick={swipe('left')}>
                  <Icon name="x" size={18} strokeWidth={2.2} />{t('pass')}
                </Button>
                <Button className="btn btn-undo" data-act="undo" disabled={!canUndo} onClick={undo}>
                  <Icon name="rotate" size={16} strokeWidth={2.2} />{t('undo')}
                </Button>
                <Button className="btn btn-apply" data-act="swipe" data-dir="right" disabled={isEmpty} onClick={swipe('right')}>
                  <Icon name="heart" size={18} strokeWidth={2} />{t(isAgency ? 'applyRoster' : 'interested')}
                </Button>
              </div>
            </div>
            <ShortlistPane active={tab === 'shortlist'} />
            <Gigs active={tab === 'gigs'} />
            <Earnings active={tab === 'earnings'} />
          </div>
          <nav className="app-tabs" data-tab={tab}>
            <span className="app-tab-pill" aria-hidden="true" />
            <a className="app-tab" href="#/creator" aria-current={tab === 'feed' ? 'page' : undefined}>
              <Icon name="grid" size={20} />{t('tabFeed')}
            </a>
            <a className="app-tab" href="#/creator/shortlist" aria-current={tab === 'shortlist' ? 'page' : undefined}>
              <Icon name="heart" size={20} />{t('tabShortlist')}
              {later ? <span className="dot">{later}</span> : null}
            </a>
            <a className="app-tab" href="#/creator/gigs" aria-current={tab === 'gigs' ? 'page' : undefined}>
              <Icon name="briefcase" size={20} />{t(isAgency ? 'tabGigsAgency' : 'tabGigs')}
              {toShoot ? <span className="dot">{toShoot}</span> : null}
            </a>
            <a className="app-tab" href="#/creator/earnings" aria-current={tab === 'earnings' ? 'page' : undefined}>
              <Icon name="wallet" size={20} />{t('tabEarn')}
            </a>
          </nav></>}
          <div className="home-ind" />
          <div id="phone-overlay">
            <ConfirmSheet />
            <GigSheet />
            <MatchOverlay />
          </div>
          {onboarding && <Onboard />}
        </div></div>
      </div>
    </div>
  )
}
