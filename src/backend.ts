import * as D from './data.ts'
import type { Brief } from './store.ts'
import { campaignRequest } from './matching.ts'
import type { Feedback } from './matching.ts'

interface Clip {
  id: string
  creatorId: string
  traits: Record<D.TraitKey, number | null>
}
interface Portfolio {
  clipId: string
  mediaUrl: string
  caption: string
}
interface Account {
  id: string
  displayName: string
  handle: string
  location: string | null
  platforms: { platform: string; followers: number | null }[]
  portfolio: Portfolio[]
}
export interface Session {
  campaignId: string
  briefKey: string
  creators: Record<string, D.Creator>
  media: Record<string, Portfolio & { creatorId: string }>
  sample: boolean
  nextClipId: string | null
  result?: Feedback
  previous?: D.Traits
}

async function request<T>(path: string, signal: AbortSignal, body?: object): Promise<T> {
  const response = await fetch(path, {
    signal, cache: 'no-store',
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  if (!response.ok) throw new Error('Matching request failed ' + response.status)
  return response.json()
}

const safeId = (id: string) => /^[\w-]{1,128}$/.test(id) && !(id in Object.prototype)
const platforms = new Set<string>(['reels', 'tiktok', 'shorts'])

function creatorFrom(account: Account, rows: Clip[]): D.Creator {
  const traits = Object.fromEntries(D.TRAITS.map(k => {
    const values = rows.map(r => r.traits[k]).filter(v => v !== null)
    return [k, values.length ? values.reduce((a, b) => a + b, 0) / values.length : .5]
  })) as D.Traits
  const followers = Math.max(-1, ...account.platforms.map(p => p.followers ?? -1))
  return {
    id: account.id, name: account.displayName, handle: account.handle.replace(/^@/, ''), city: account.location ?? '',
    followers, avgViews: -1, indexedClips: rows.length, contentIds: rows.map(r => r.id),
    platforms: account.platforms.map(p => p.platform).filter((s): s is D.Platform => platforms.has(s)),
    traits, tier: followers >= 10000 ? 'medium' : 'micro',
    avatar: { initials: account.displayName.slice(0, 2).toUpperCase(), colors: ['#f97821', '#972456'] },
  }
}

export async function connect(brief: Brief, signal: AbortSignal): Promise<Session | null> {
  const response = await fetch('/api/clips', { signal, cache: 'no-store' })
  if (response.status === 204 || (response.headers.get('content-type')?.includes('text/html') && import.meta.env.DEV)) return null
  if (!response.ok) throw new Error('Catalog unavailable')
  const { clips }: { clips: Clip[] } = await response.json()
  const { creators: accounts } = await request<{ creators: Account[] }>('/demo/creators.json', signal)
  const creators: Session['creators'] = {}
  const media: Session['media'] = {}
  const sample = clips.every(c => D.contentById[c.id]?.creatorId === c.creatorId)
  for (const account of accounts) {
    if (!safeId(account.id)) throw new Error('Invalid creator')
    const rows = clips.filter(c => c.creatorId === account.id)
    if (!rows.length) continue
    creators[account.id] = sample ? D.creatorById[account.id] : creatorFrom(account, rows)
    for (const { id } of rows) {
      const item = account.portfolio.find(p => p.clipId === id)
      if (!safeId(id) || !item || (!sample && item.mediaUrl !== '/media/clips/' + id)) throw new Error('Mismatched media')
      media[id] = { ...item, creatorId: account.id }
    }
  }
  if (!clips.length || Object.keys(media).length !== clips.length) throw new Error('Incomplete catalog')
  const payload = campaignRequest(brief)
  const data = await request<Pick<Session, 'campaignId' | 'nextClipId'>>('/api/campaigns', signal, payload)
  if (!data.campaignId || !data.nextClipId || !Object.hasOwn(media, data.nextClipId)) throw new Error('No eligible clips')
  return { briefKey: JSON.stringify(payload), campaignId: data.campaignId, nextClipId: data.nextClipId, sample, media, creators }
}

export async function submitVote(session: Session, swipe: D.Swipe, signal: AbortSignal): Promise<Session> {
  const result = await request<Feedback>('/api/feedback', signal, {
    campaignId: session.campaignId, clipId: swipe.id, verdict: swipe.verdict,
  })
  if ((result.nextClipId !== null && !Object.hasOwn(session.media, result.nextClipId))
    || !D.TRAITS.every(k => result.preferences[k] === null || Number.isFinite(result.preferences[k]))
    || !result.creatorRanking.every(r => Object.hasOwn(session.creators, r.creatorId) && Number.isFinite(r.score)
      && r.supportingClipIds.every(id => session.media[id]?.creatorId === r.creatorId))) {
    throw new Error('Feedback does not match the catalog')
  }
  return { ...session, previous: preferenceWeights(session), result, nextClipId: result.nextClipId }
}

export function preferenceWeights(session: Session): D.Traits {
  return Object.fromEntries(D.TRAITS.map(k => [k, session.result?.preferences[k] ?? 0])) as D.Traits
}
