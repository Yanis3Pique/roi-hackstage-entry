import * as D from './data.ts'
import type { Campaign, Creator, Traits } from './data.ts'
import type { State } from './store.ts'
import { PLATFORM } from './icons.tsx'
import { date, eur, t, tr } from './i18n.ts'
import type { Tr } from './i18n.ts'
import { campaignRequest, rankSamples, samplePreferences } from './matching.ts'
import { preferenceWeights } from './backend.ts'

export const weightsOf = (s: Pick<State, 'swipes' | 'session'>): Traits =>
  s.session ? preferenceWeights(s.session) : samplePreferences(s.swipes)
export const me: Creator = D.creatorById[D.ME]
export const meMedium: Creator = D.creatorById[D.ME_MEDIUM]

export function myTraits(dna: State['dna']): Traits {
  const clips = dna.clips.length ? dna.clips : me.contentIds
  const mean = (k: D.TraitKey) => clips.reduce((a, id) => a + D.contentById[id].traits[k], 0) / clips.length
  return Object.fromEntries(D.TRAITS.map((k) => [k, Math.min(1, Math.max(0, mean(k) + (dna.nudge[k] ?? 0)))])) as Traits
}

export const onboardingOf = (s: Pick<State, 'onboarded' | 'creatorPersona'>): boolean => !s.onboarded && s.creatorPersona === 'micro'

export function activeCreator(s: Pick<State, 'creatorPersona'> & { dna?: State['dna'] }): Creator {
  if (s.creatorPersona === 'medium') return meMedium
  return s.dna && s.creatorPersona === 'micro' ? { ...me, traits: myTraits(s.dna) } : me
}

export function campaignNumbers(s: State) {
  const b = s.brief, h = D.hero, d = s.dashboard
  const posts = b.posts * b.perCreator
  const delivered = Math.min(d.delivered, posts)
  const approved = Math.min(d.approved, delivered)
  const live = Math.min(d.live, approved)
  const invited = s.invited || b.posts
  const mine = s.gigs.some((g) => g.id === h.id) ? 1 : 0
  const accepted = Math.min(invited, b.posts, Math.max(Math.ceil(delivered / b.perCreator), Math.round(invited * h.accepted / h.invited) + mine))
  const claimed = Math.min(posts, Math.max(accepted * b.perCreator, delivered, d.claimed))
  const budget = D.brandTotal(posts * b.price)
  const spent = D.brandTotal(approved * b.price)
  return {
    posts, price: b.price, budget, spent, left: budget - spent, delivered, approved, live, claimed,
    invited, accepted, views: live * h.avgViewsPerPost, baseDelivered: delivered,
  }
}

export type CampaignView = Omit<Campaign, 'deliverable' | 'postsLeft'> & { deliverable: Campaign['deliverable']; postsLeft: number | null }
export function campaignView(s: State, c: Campaign): CampaignView {
  if (c.id !== D.hero.id) return c
  const n = campaignNumbers(s)
  const publisher = s.brandPersona === 'agency' ? { kind: 'agency' as const, agency: D.AGENCY_DEMAND_NAME } : { kind: 'brand' as const }
  const b = s.brief
  return { ...c, publisher, due: b.deadline, reserve: b.perCreator, platforms: b.platforms, invited: s.inviteAt > 0,
    product: b.product ? { ro: b.product, en: b.product } : c.product,
    task: b.description ? { ro: b.description, en: b.description } : c.task,
    asks: b.rules?.filter(Boolean).map(rule => ({ ro: rule, en: rule })) ?? c.asks,
    adsMonths: b.usageRights ? 3 : 0,
    usage: b.usageRights ? c.usage : { ro: t('noAdsUsage'), en: t('noAdsUsage') },
    pricePerPost: s.brief.price, postsTotal: s.brief.posts, postsLeft: Math.max(0, n.posts - n.claimed), deliverable: s.brief.deliverable, collab: s.brief.deliverable === 'own-account' ? 'own' : 'ugc' }
}

export function rosterMatch(s: State, c: Campaign): { count: number; topMatch: number; matched: Creator[] } {
  const w = c.id === D.hero.id && s.swipes.length ? weightsOf(s) : c.styleWeights
  const scored = D.pulseRoster.map((cr) => ({ cr, m: D.match(cr.traits, w) })).sort((a, b) => b.m - a.m)
  const matched = scored.filter((x) => x.m >= 68).map((x) => x.cr)
  const top = scored[0]?.m ?? 82
  return { count: Math.max(2, matched.length), topMatch: Math.max(top, 78), matched: matched.length ? matched : scored.slice(0, 3).map((x) => x.cr) }
}

export function myMatch(s: State, c: Campaign): number {
  const w = c.id === D.hero.id && s.swipes.length ? weightsOf(s) : c.styleWeights
  if (s.creatorPersona === 'agency') return rosterMatch(s, c).topMatch
  return D.match(activeCreator(s).traits, w)
}

export const dayIso = (offset: number): string => {
  const d = new Date(`${D.hero.start}T12:00:00`)
  d.setDate(d.getDate() + offset)
  return d.toISOString().slice(0, 10)
}

export function barRatios(n: ReturnType<typeof campaignNumbers>): Record<string, number> {
  return { delivered: n.delivered / n.posts, left: n.left / n.budget, claimed: n.claimed / n.posts, approved: n.approved / n.posts, live: n.live / n.posts }
}


export const LIMITS = ['floor', 'barter', 'ugc', 'ads', 'formats'] as const
export const FLOOR_EUR = 10
export function breaksLimits(s: Pick<State, 'dna' | 'creatorPersona'>, c: Campaign): boolean {
  const has = (id: string) => s.dna.limits.includes(id)
  return (has('floor') && postsFor(s, c) * c.pricePerPost < FLOOR_EUR)
    || (has('barter') && !!c.perk)
    || (has('ugc') && c.collab === 'ugc')
    || (has('ads') && c.adsMonths > 0)
    || (has('formats') && !c.platforms.includes('tiktok'))
}

export function feedIdsOf(s: State): string[] {
  const filtered = s.creatorPersona === 'micro'
  const invited = s.inviteAt > 0
  const list = D.campaigns.filter((c) => {
    if (c.id === D.hero.id) return invited || !filtered || !breaksLimits(s, campaignView(s, c))
    return !filtered || (myMatch(s, c) >= D.MATCH_MIN && !breaksLimits(s, c))
  })
  const rank = (c: Campaign) => (c.id === D.hero.id ? 2 : 0)
  return list
    .map((c) => ({ id: c.id, r: rank(c), m: myMatch(s, c) }))
    .sort((a, b) => b.r - a.r || b.m - a.m)
    .map((x) => x.id)
}


const day = (iso: string) => new Date(`${iso}T12:00:00`).getDate()
export function windowRange(w: [string, string]): string {
  const same = new Date(`${w[0]}T12:00:00`).getMonth() === new Date(`${w[1]}T12:00:00`).getMonth()
  return same ? `${day(w[0])}-${date(w[1])}` : `${date(w[0])}-${date(w[1])}`
}

export interface Deal {
  posts: number; total: number; own: boolean
  net: string
  line: string
  collab: string; window: string | null; ads: string
  trigger: string
  roi: string
  held: string | null
}

export const postsFor = (s: Pick<State, 'creatorPersona'>, c: Campaign): number => (s.creatorPersona === 'agency' ? c.reserve * Math.floor(Math.min(4, c.postsTotal / c.reserve)) : c.reserve)

export function dealOf(s: State, c: CampaignView, posts: number = postsFor(s, c)): Deal {
  const own = c.collab === 'own'
  const total = posts * c.pricePerPost
  const net = t('dealNet', { total: eur(total) })
  const ads = c.adsMonths === 3 ? t('adDays') : c.adsMonths > 0 ? t('chipAds', { n: c.adsMonths }) : t('chipNoAds')
  return {
    posts, total, own, net, ads,
    line: t(posts === 1 ? (c.id === D.hero.id && !s.brief.description && c.platforms[0] === 'reels' ? 'miraLine' : 'dealLineOne') : 'dealLine', { n: posts, plat: PLATFORM[c.platforms[0]][0], min: c.minutes, due: t('dueBy', { date: date(c.due) }) }),
    collab: own ? t('chipOwn') : t('chipUgc'),
    window: own && c.window ? t('chipWindow', { range: windowRange(c.window) }) : null,
    trigger: own ? t('payOwn') : t('payUgc'),
    roi: t('roiLine'),
    held: c.id === D.hero.id && s.inviteAt > 0 ? t('heldLine', { total: eur(total) }) : null,
  }
}

export function whyTraits(traits: Traits, weights: Traits, n = 3): D.TraitKey[] {
  return D.TRAITS.map((k) => [k, weights[k] * (traits[k] * 2 - 1)] as const).filter(([k, v]) => weights[k] > 0 && v > 0.025).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k)
}
export function whyYou(s: State, c: Campaign): { keys: D.TraitKey[]; sentence: string } {
  const w = c.id === D.hero.id && s.swipes.length ? weightsOf(s) : c.styleWeights
  const keys = whyTraits(activeCreator(s).traits, w, 3)
  const list = keys.map((k) => { const x = t(`t_${k}`); return x[0].toLowerCase() + x.slice(1) }).join(', ')
  return { keys, sentence: keys.length ? t('whySentence', { brand: c.brand, list }) : '' }
}

export function termList(s: State, c: CampaignView, d: Deal): Array<[label: string, text: string]> {
  const due = date(c.due)
  const pay = `${d.net}${c.perk ? `, ${tr(c.perk)}` : ''}. ${d.trigger}`
  return [
    [t('termTimeline'), d.own && c.window ? t('timelineOwn', { due, range: windowRange(c.window) }) : t('timelineUgc', { due })],
    [t('termDeliv'), c.id === D.hero.id && s.brief.description ? tr(c.task) : d.line],
    [t('termRules'), c.asks.map(tr).join('. ')],
    [t('termCollab'), d.own ? t('dWhereOwn') : t('dWhereClip')],
    [t('termPay'), pay],
    [t('termContract'), d.roi],
    [t('termUsage'), tr(c.usage)],
  ]
}

export function shortlistStats(s: Pick<State, 'swipes' | 'brief' | 'session' | 'selected'>) {
  const w = weightsOf(s)
  const creators = s.session?.creators ?? D.creatorById
  const result = s.session ? s.session.result : rankSamples(campaignRequest(s.brief), s.swipes)
  const all = (result?.creatorRanking ?? []).map(row => ({
    c: creators[row.creatorId], m: Math.round(row.score * 100),
    clips: row.supportingClipIds, reasons: row.reasons,
  })).filter(({ c }) => c && (s.brief.allowAgencies || !c.agency))
  const needed = s.brief.posts
  const selected = s.selected
  const qualified = selected ? all.filter(({ c }) => selected.includes(c.id)) : all.slice(0, needed)
  return { w, all, qualified, n: qualified.length, needed }
}


export type GigStatus = 'todo' | 'checked' | 'review' | 'approved' | 'posted' | 'paid'
export interface GigRow {
  id: string; brand: string; hue: number; cover: D.CoverSpec; task: Tr; posts: number; total: number; due: string
  status: GigStatus; own: boolean; mine: boolean; rosterCount?: number; isNew: boolean; changes: boolean
  net: string; postUrl?: string; approvedAt?: string; windowStart: string | null
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export function gigRowsOf(s: State): GigRow[] {
  const mine = s.gigs.map((g): GigRow => {
    const c = campaignView(s, D.campaignById[g.id])
    const d = dealOf(s, c, g.posts)
    return {
      id: g.id, brand: c.brand, hue: c.hue, cover: c.cover, task: c.task, posts: g.posts, total: d.total, due: c.due, status: g.stage ?? 'todo', own: d.own, mine: true,
      rosterCount: g.rosterCount, isNew: Date.now() - g.at < 8000, changes: !!g.changes, net: d.net, postUrl: g.postUrl, approvedAt: g.approvedAt, windowStart: c.window ? c.window[0] : null,
    }
  })
  const past = D.pastGigs.map((g): GigRow => ({
    id: g.id, brand: g.brand, hue: g.hue, cover: g.cover, task: g.task, posts: g.posts, total: g.posts * g.price, due: g.date, status: g.status, own: false, mine: false, isNew: false, changes: false,
    net: t('dealNet', { total: eur(g.posts * g.price) }), windowStart: null,
  }))
  return [...mine, ...past]
}

export type GigGroup = 'soon' | 'review' | 'done'
export function gigGroup(g: GigRow): GigGroup {
  if (g.status === 'todo' || g.status === 'checked') return 'soon'
  if (g.status === 'review') return 'review'
  if (g.status === 'approved' && g.mine && g.own) return 'soon'
  return 'done'
}
export const GROUPS: GigGroup[] = ['soon', 'review', 'done']
export const byUrgency = (a: GigRow, b: GigRow) => a.due.localeCompare(b.due)

export function payoutDate(g: GigRow): string {
  return g.own && g.windowStart ? addDays(g.windowStart, 2) : addDays(g.approvedAt ?? D.LATER_DAY, 2)
}
