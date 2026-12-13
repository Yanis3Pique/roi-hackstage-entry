import * as D from './data.ts'
import type { BrandPersona, CreatorPersona, Deliverable, Platform, Swipe } from './data.ts'

import type { Session } from './backend.ts'
import { postOp, startSync } from './sync.ts'

const STORE = 'roi-demo-v4'

export interface FeedItem { id: string; creatorId: string; img: string; posts: number; at: number; flag: number; status: 'pending' | 'approved' | 'auto' | 'changes'; reason?: 'music'; gig?: string }
export interface Brief { title: string; product: string; description: string; deadline: string; posts: number; price: number; deliverable: Deliverable; usageRights: boolean; platforms: Platform[]; allowAgencies: boolean; perCreator: number; rules: string[] | null }
export interface Dashboard { started: boolean; delivered: number; approved: number; live: number; claimed: number; feed: FeedItem[]; seq: number; nextAt: number }
export interface CreatorSwipe { id: string; verdict: 'apply' | 'pass' | 'later' }
export interface LastSwipe { id: string; dir: 'left' | 'right' }
export type GigStage = 'todo' | 'checked' | 'review' | 'approved' | 'posted' | 'paid'
export interface Gig { id: string; posts: number; at: number; rosterCount?: number; stage: GigStage; tries: number; deliveryId?: string; postUrl?: string; approvedAt?: string; changes?: boolean }
export type Overlay = { kind: 'invite' } | { kind: 'match'; id: string } | { kind: 'confirm'; id: string } | { kind: 'creator'; id: string } | { kind: 'gig'; id: string } | null
export interface Dna { source: 'tiktok' | 'clips' | null; clips: string[]; nudge: Partial<Record<D.TraitKey, number>>; limits: string[] }
export interface Payout { name: string; iban: string }

export interface Saved {
  session: Session | null; selected: string[] | null; sentIds: string[]
  swipes: Swipe[]; styleInBrief: boolean; invited: number; filter: string; lastBrand: string
  brandPersona: BrandPersona; creatorPersona: CreatorPersona
  brief: Brief; dashboard: Dashboard; creatorDeck: CreatorSwipe[]; gigs: Gig[]
  inviteAt: number; lastSwipe: LastSwipe | null; passLog: string[]
  onboarded: boolean; dna: Dna; payout: Payout | null; laterShown: boolean
}
export interface State extends Saved { overlay: Overlay }

export const freshDna = (): Dna => ({ source: null, clips: [...D.creatorById[D.ME].contentIds], nudge: {}, limits: [] })

export const fresh = (): Saved => ({
  session: null, selected: null, sentIds: [],
  swipes: [], styleInBrief: false, invited: 0, filter: 'all', lastBrand: 'brand/brief',
  brandPersona: 'brand', creatorPersona: 'micro',
  brief: { title: '', product: '', description: '', deadline: D.hero.end, posts: D.hero.postsTotal, price: D.hero.pricePerPost, deliverable: 'own-account', usageRights: true, platforms: ['reels'], allowAgencies: true, perCreator: D.hero.postsPerCreator, rules: null },
  dashboard: { started: false, delivered: 0, approved: 0, live: 0, claimed: 0, feed: [], seq: 0, nextAt: 0 },
  creatorDeck: [], gigs: [], inviteAt: 0, lastSwipe: null, passLog: [],
  onboarded: false, dna: freshDna(), payout: null, laterShown: false,
})

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? localStorage.getItem('roi-demo-v3') ?? 'null')
    if (s?.brief && !s.brief.deadline) {
      const { dna, onboarded, creatorPersona, brandPersona, payout } = s
      return { ...fresh(), dna: { ...freshDna(), ...dna }, onboarded, creatorPersona, brandPersona, payout }
    }
    if (s && s.brief && s.dashboard) return { ...fresh(), ...s, brief: { ...fresh().brief, ...s.brief }, dna: { ...freshDna(), ...s.dna }, gigs: (s.gigs ?? []).map((g: Gig) => ({ ...g, stage: g.stage ?? 'todo', tries: g.tries ?? 0 })) }
  } catch {}
  return fresh()
}

let state: State = { ...load(), overlay: null }
const listeners = new Set<() => void>()

function save() {
  const { overlay: _overlay, ...rest } = state
  try { localStorage.setItem(STORE, JSON.stringify(rest)) } catch {}
}

function set(patch: Partial<State> | ((s: State) => Partial<State>), persist = true) {
  const next = typeof patch === 'function' ? patch(state) : patch
  if (next.brief && state.session && !('session' in next)) {
    next.styleInBrief = false
  }
  state = { ...state, ...next }
  if (persist) save()
  listeners.forEach((fn) => fn())
}

export const store = {
  get: (): State => state,
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },

  setBrandPersona(brandPersona: BrandPersona) { set({ brandPersona }) },
  setCreatorPersona(creatorPersona: CreatorPersona) { set({ creatorPersona }) },

  setSession(session: Session | null, swipes: Swipe[]) {
    set({ session, swipes, selected: null, filter: 'all', styleInBrief: false })
  },
  commitSwipe(swipe: Swipe, session: Session | null) {
    set(s => ({ swipes: [...s.swipes, swipe], session, selected: null }))
  },
  selectCreators(selected: string[]) { set({ selected }) },
  addStyle() { if (state.swipes.length) set({ styleInBrief: true }) },
  restartStyle() {
    const entries = state.swipes.map((s) => ({ id: s.id, dir: (s.verdict === 'like' ? 'right' : s.verdict === 'super' ? 'up' : 'left') as 'right' | 'up' | 'left' }))
    set({ swipes: [], session: null, selected: null, styleInBrief: false })
    return entries
  },

  setBriefField(key: 'title' | 'product' | 'description' | 'deadline', value: string) {
    set((s) => ({ brief: { ...s.brief, [key]: value } }))
  },
  setPosts(posts: number) { set((s) => ({ brief: { ...s.brief, posts } })) },
  setPrice(price: number) { set((s) => ({ brief: { ...s.brief, price } })) },
  setDeliverable(deliverable: Deliverable) { set((s) => ({ brief: { ...s.brief, deliverable } })) },
  setRights(usageRights: boolean) { set((s) => ({ brief: { ...s.brief, usageRights } })) },
  setAllowAgencies(allowAgencies: boolean) { set((s) => ({ brief: { ...s.brief, allowAgencies } })) },
  setPlatforms(platforms: Platform[]) { set((s) => ({ brief: { ...s.brief, platforms } })) },
  setPerCreator(perCreator: number) { set((s) => ({ brief: { ...s.brief, perCreator } })) },
  setRules(rules: string[]) { set((s) => ({ brief: { ...s.brief, rules } })) },

  setFilter(filter: string) { set({ filter }) },
  sendInvites(sentIds: string[]) {
    const at = Date.now()
    const dashboard = { ...fresh().dashboard, claimed: state.dashboard.claimed }
    set({ invited: sentIds.length, sentIds, dashboard, laterShown: false, overlay: null })
    const { price, posts, deadline, platforms, deliverable, perCreator, usageRights } = state.brief
    void postOp({ op: 'invite', at, n: state.invited, offer: { price, posts, deadline, platforms, deliverable, perCreator, usageRights } })
  },
  receiveInvite(at: number, offer?: Partial<Brief>) {
    if (at <= state.inviteAt || state.gigs.some(g => g.id === D.hero.id)) return false
    set((s) => ({ inviteAt: at, ...(offer && !s.sentIds.length && location.hash.startsWith('#/creator') && { brief: { ...s.brief, ...offer } }), creatorDeck: s.creatorDeck.filter((x) => x.id !== D.hero.id), lastSwipe: s.lastSwipe?.id === D.hero.id ? null : s.lastSwipe }))
    return true
  },
  setLastBrand(lastBrand: string) { if (lastBrand !== state.lastBrand) set({ lastBrand }) },

  commitCreator(id: string, dir: 'left' | 'right' | 'up') {
    set((s) => {
      const right = dir === 'right'
      const creatorDeck = [...s.creatorDeck.filter((x) => x.id !== id), { id, verdict: right ? 'later' as const : 'pass' as const }]
      const lastSwipe: LastSwipe = { id, dir: right ? 'right' : 'left' }
      if (!right) return { creatorDeck, lastSwipe, passLog: [...s.passLog, id] }
      return { creatorDeck, lastSwipe, overlay: { kind: 'confirm', id } as Overlay }
    })
  },
  applyGig(id: string) {
    set((s) => {
      const c = D.campaignById[id]
      const isTalentAgency = s.creatorPersona === 'agency'
      const rosterCount = isTalentAgency ? Math.min(4, id === D.hero.id ? s.brief.posts : 4) : undefined
      const reserved = (id === D.hero.id ? s.brief.perCreator : c.reserve) * (rosterCount ?? 1)
      const had = s.gigs.some((g) => g.id === id)
      const gigs = had ? s.gigs : [{ id, posts: reserved, at: Date.now(), rosterCount, stage: 'todo' as GigStage, tries: 0 }, ...s.gigs]
      const dashboard = id === D.hero.id && !had ? { ...s.dashboard, claimed: s.dashboard.claimed + reserved } : s.dashboard
      const creatorDeck = s.creatorDeck.some((x) => x.id === id) ? s.creatorDeck.map((x) => (x.id === id ? { ...x, verdict: 'apply' as const } : x)) : [...s.creatorDeck, { id, verdict: 'apply' as const }]
      return { creatorDeck, gigs, dashboard, overlay: { kind: 'match', id } as Overlay }
    })
  },
  undoCreator(): LastSwipe | null {
    const last = state.lastSwipe
    if (!last) return null
    set((s) => {
      const applied = s.gigs.find((g) => g.id === last.id)
      const gigs = s.gigs.filter((g) => g.id !== last.id)
      const dashboard = applied && last.id === D.hero.id ? { ...s.dashboard, claimed: Math.max(0, s.dashboard.claimed - applied.posts) } : s.dashboard
      return {
        creatorDeck: s.creatorDeck.filter((x) => x.id !== last.id), gigs, dashboard, lastSwipe: null,
        passLog: last.dir === 'left' ? s.passLog.slice(0, s.passLog.lastIndexOf(last.id)).concat(s.passLog.slice(s.passLog.lastIndexOf(last.id) + 1)) : s.passLog,
        overlay: null,
      }
    })
    return last
  },
  restartFeed() {
    const entries = state.creatorDeck.map((s) => ({ id: s.id, dir: (s.verdict === 'pass' ? 'left' : 'right') as 'right' | 'left' }))
    set({ creatorDeck: [], lastSwipe: null })
    return entries
  },

  markStarted() { if (!state.dashboard.started) set((s) => ({ dashboard: { ...s.dashboard, started: true } })) },
  setNextAt(nextAt: number) { set((s) => ({ dashboard: { ...s.dashboard, nextAt } }), false) },
  feedArrive(item: FeedItem, nextAt: number, max: number) {
    set((s) => {
      const d = s.dashboard
      return { dashboard: { ...d, seq: d.seq + 1, nextAt, delivered: d.delivered + item.posts, feed: [item, ...d.feed].slice(0, max) } }
    })
  },
  approve(id: string, how: 'approved' | 'auto' | 'changes'): FeedItem | null {
    const it = state.dashboard.feed.find((x) => x.id === id)
    if (!it || it.status !== 'pending') return null
    const next: FeedItem = { ...it, status: how }
    set((s) => {
      const d = s.dashboard
      const add = how === 'changes' ? 0 : it.posts
      return { dashboard: { ...d, approved: d.approved + add, live: d.live + add, feed: d.feed.map((x) => (x.id === id ? next : x)) } }
    })
    if (it.gig) void postOp({ op: 'review', id, verdict: how })
    return next
  },

  setDna(patch: Partial<Dna>) { set((s) => ({ dna: { ...s.dna, ...patch } })) },
  finishOnboarding() { set({ onboarded: true }) },

  runCheck(id: string): boolean {
    const g = state.gigs.find((x) => x.id === id)
    if (!g) return false
    const ok = g.tries >= 1
    set((s) => ({ gigs: s.gigs.map((x) => (x.id === id ? { ...x, tries: x.tries + 1, stage: ok ? 'checked' as const : x.stage, changes: false } : x)) }))
    return ok
  },
  sendGig(id: string) {
    const g = state.gigs.find((x) => x.id === id)
    if (!g || g.stage !== 'checked') return
    const deliveryId = `ioana-${Date.now()}`
    set((s) => ({ gigs: s.gigs.map((x) => (x.id === id ? { ...x, stage: 'review' as const, deliveryId } : x)) }))
    void postOp({ op: 'deliver', item: { id: deliveryId, creatorId: D.ME, gig: id, posts: g.posts, img: D.contentById[D.creatorById[D.ME].contentIds[0]].img } })
  },
  receiveReviews(reviews: ReadonlyArray<{ id: string; verdict: string }>): 'approved' | 'changes' | null {
    const answer = (g: Gig) => (g.deliveryId && g.stage === 'review' ? reviews.find((x) => x.id === g.deliveryId) : undefined)
    const first = state.gigs.map(answer).find(Boolean)
    if (!first) return null
    set((s) => ({
      gigs: s.gigs.map((g) => {
        const r = answer(g)
        if (!r) return g
        return r.verdict === 'changes' ? { ...g, stage: 'todo' as const, tries: 1, changes: true, deliveryId: undefined } : { ...g, stage: 'approved' as const, approvedAt: D.LATER_DAY }
      }),
    }))
    return first.verdict === 'changes' ? 'changes' : 'approved'
  },
  receiveDelivery(item: { id: string; creatorId: string; img: string; posts: number; gig?: string; at?: number }) {
    if (state.dashboard.feed.some((x) => x.id === item.id)) return
    if (!/^ioana-\d+$/.test(item.id) || item.creatorId !== D.ME || !Number.isInteger(item.posts) || item.posts < 1) return
    const it: FeedItem = { id: item.id, creatorId: D.ME, img: D.contentById[D.creatorById[D.ME].contentIds[0]].img, posts: item.posts, at: item.at ?? Date.now(), flag: -1, status: 'pending', gig: item.gig }
    set((s) => ({ dashboard: { ...s.dashboard, delivered: s.dashboard.delivered + it.posts, feed: [it, ...s.dashboard.feed].slice(0, 14) } }))
  },
  seedDeliveries() {
    if (state.dashboard.feed.some((x) => x.id === 'seed-auto')) return
    const ids = state.sentIds.length ? state.sentIds : D.campaignRoster
    const pic = (cid: string) => {
      const first = state.session?.creators[cid]?.contentIds[0] ?? D.creatorById[cid]?.contentIds[0]
      return D.contentById[first]?.img ?? ''
    }
    const now = Date.now()
    const auto: FeedItem = { id: 'seed-auto', creatorId: ids[0], img: pic(ids[0]), posts: 1, at: now - 4000, flag: -1, status: 'auto' }
    const flagged: FeedItem = { id: 'seed-flag', creatorId: ids[1], img: pic(ids[1]), posts: 1, at: now - 2000, flag: -1, status: 'pending', reason: 'music' }
    const items = state.brief.posts > 1 && ids.length > 1 ? [flagged, auto] : [auto]
    set((s) => ({ dashboard: { ...s.dashboard, seq: s.dashboard.seq + items.length, delivered: s.dashboard.delivered + items.length, approved: s.dashboard.approved + 1, live: s.dashboard.live + 1, feed: [...items, ...s.dashboard.feed] } }))
  },
  markLater() { if (!state.laterShown) set({ laterShown: true }) },

  savePayout(payout: Payout) { set({ payout }) },
  addPostLink(id: string, postUrl: string) { set((s) => ({ gigs: s.gigs.map((g) => (g.id === id && g.stage === 'approved' ? { ...g, stage: 'posted' as const, postUrl } : g)) })) },
  payoutDay(id: string) { set((s) => ({ gigs: s.gigs.map((g) => (g.id === id && (g.stage === 'approved' || g.stage === 'posted') ? { ...g, stage: 'paid' as const } : g)) })) },

  setOverlay(overlay: Overlay) { set({ overlay }, false) },

  reset() { set({ ...fresh(), overlay: null }) },
  resetDemo() { set({ ...fresh(), overlay: null }); void postOp({ op: 'reset' }) },
}

export type Store = typeof store

startSync()
