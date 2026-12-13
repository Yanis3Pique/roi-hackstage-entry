import { Button } from '@ui-sdk/react/button'
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'
import * as D from '../data.ts'
import type { Creator, Traits } from '../data.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Mascot } from '../components/Mascot.tsx'
import { Icon, PLATFORM } from '../icons.tsx'
import { useStore } from '../hooks.ts'
import { t, tr } from '../i18n.ts'
import { store } from '../store.ts'
import { campaignRequest } from '../matching.ts'
import { shortlistStats, whyTraits } from '../derive.ts'

const FILTERS: Record<string, (c: Creator) => boolean> = {
  all: () => true,
  small: (c) => c.followers < 1000,
  micro: (c) => c.tier === 'micro',
  medium: (c) => c.tier === 'medium',
  agencies: (c) => Boolean(c.agency),
  tiktok: (c) => c.platforms.includes('tiktok'),
  reels: (c) => c.platforms.includes('reels'),
  shorts: (c) => c.platforms.includes('shorts'),
}
const filterLabel = (f: string) => {
  if (f === 'all') return t('filterAll')
  if (f === 'small') return t('filterSmall', { n: 1000 })
  if (f === 'micro') return t('filterMicro')
  if (f === 'medium') return t('filterMedium')
  if (f === 'agencies') return t('filterAgencies')
  return PLATFORM[f as keyof typeof PLATFORM][0]
}

function why(c: Creator, w: Traits) {
  return whyTraits(c.traits, w, 3).map((k) => <span key={k} className="chip"><Icon name="check" size={12} strokeWidth={2.4} />{t(`t_${k}`)}</span>)
}

export function Shortlist() {
  const swipes = useStore((s) => s.swipes)
  const filter = useStore((s) => s.filter)
  const persona = useStore((s) => s.brandPersona)
  const brief = useStore((s) => s.brief)
  const session = useStore(s => s.session)
  const selected = useStore(s => s.selected)
  const sample = !session || session.sample
  if (!swipes.length || (session && session.briefKey !== JSON.stringify(campaignRequest(brief)))) {
    return (
      <div className="page is-mid"><div className="page-head"><div><h1 className="h1">{t('slTitle')}</h1><p className="lede">{t('slSub')}</p></div></div>
        <section className="card form-card"><div className="style-empty"><div><b>{t('emptyShortlist')}</b><p>{t('styleEmptyBody')}</p><a className="btn btn-primary" href="#/brand/style">{t('emptyShortlistCta')} <Icon name="arrowRight" size={16} /></a></div></div></section></div>
    )
  }
  const { w, all, qualified, n } = shortlistStats({ swipes, brief, session, selected })
  const chosen = qualified.map(({ c }) => c.id)
  const filters = sample ? Object.keys(FILTERS) : ['all', 'reels']
  const list = all.filter(({ c }) => (FILTERS[filter] ?? FILTERS.all)(c))
  const byFollowers = [...D.creators].sort((a, b) => b.followers - a.followers)
  const small = all.slice(0, 5).find(({ c }) => sample && c.followers < 1000)
  const first = small?.c.name.split(' ')[0]
  return (
    <div className="page is-mid sl">
      <div className="page-head">
        <div>
          <p className="eyebrow">{persona === 'agency' ? `${D.AGENCY_DEMAND_NAME} · ${tr(D.hero.name)}` : brief.title || tr(D.hero.name)}</p>
          <h1 className="h1">{t('slTitle')}</h1>
          <p className="lede">{t('slSub')}</p>
        </div>
        <Button className="btn btn-primary" data-act="invite" disabled={!n} id="invite-all" onClick={() => store.setOverlay({ kind: 'invite' })}><Icon name="send" size={15} />{t('inviteAll', { n })}</Button>
      </div>
      <ToggleGroup className="filters" aria-label={t('slTitle')} value={[filter]} deselectable={false} onValueChange={(v) => { if (v[0]) store.setFilter(v[0]) }}>
        {filters.map((f) => <Toggle key={f} value={f} className="tag" data-act="filter" data-val={f}>{filterLabel(f)}</Toggle>)}
      </ToggleGroup>
      {small && (
        <section className="card callout"><span className="spark"><Icon name="target" size={18} strokeWidth={2} /></span>
          <div><b>{t('callout', { name: first!, n: small.c.followers })}</b><span>{t('calloutSub', { first: first!, rank: byFollowers.indexOf(small.c) + 1, total: D.creators.length })}</span></div></section>
      )}
      <section className="card list"><div className="list-meta"><span>{t('slCount', { n: all.length, k: list.length })}</span><span>{t('slScore')}</span></div>
        {list.length ? list.map(({ c, m, clips }, i) => {
          const rank = all.findIndex((r) => r.c === c) + 1
          return (
            <div key={c.id} className={`crow is-open-row${chosen.includes(c.id) ? ' is-hero' : ''}${i === 0 ? ' has-mascot' : ''}`} data-creator={c.id}>
              <button type="button" className="inspect-creator" aria-label={c.name} onClick={() => store.setOverlay({ kind: 'creator', id: c.id })} />
              {i === 0 && <Mascot className="m-row" />}
              <span className="rank">
                <input type="checkbox" checked={chosen.includes(c.id)} aria-label={t('slSelect') + ' ' + c.name}
                  onChange={e => store.selectCreators(e.target.checked ? [...chosen, c.id] : chosen.filter(id => id !== c.id))} />
                <small>{rank}</small>
              </span><Avatar c={c} size={40} />
              <div className="who">
                <b>
                  {c.name}
                  {c.followers >= 0 && (c.followers < 1000
                    ? <span className="pill brand">{t('filterSmall', { n: 1000 })}</span>
                    : <span className="pill grey">{t(c.tier === 'micro' ? 'tierMicro' : 'tierMedium')}</span>)}
                  {c.agency && <span className="pill agency-pill">{c.agency}</span>}
                </b>
                <span>@{c.handle}{c.city && ' · ' + c.city} · {t('aiIndexed', { n: c.contentIds.length })}</span>
                {c.followers >= 0 && <span>{t('followersN', { n: c.followers })}{c.avgViews >= 0 && ' · ' + t('avgViews', { n: c.avgViews })}</span>}
              </div>
              <div className="crow-x"><div className="thumbs">{clips.map((id) => !sample ? <span key={id} className="video-tile"><Icon name="play" size={16} /></span> : <img key={id} src={D.contentById[id].img} alt="" loading="lazy" draggable={false} />)}</div>
                <div className="why"><span className="why-lbl">{t('whyLbl')}</span>{why(c, w)}</div></div>
              <div className="pct"><b data-match>{m}</b><span>{t('slScore')}</span></div>
            </div>
          )
        }) : <div className="feed-empty">{t('emptyFilter')}</div>}
      </section>
    </div>
  )
}
