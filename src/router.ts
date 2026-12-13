import { useSyncExternalStore } from 'react'
import { store } from './store.ts'

export type RouteId = 'home' | 'brand/brief' | 'brand/style' | 'brand/shortlist' | 'brand/campaign' | 'creator/feed' | 'creator/shortlist' | 'creator/gigs' | 'creator/earnings'
export type RouteKind = 'home' | 'brand' | 'creator'

export const ROUTES: Record<RouteId, { hash: string; kind: RouteKind }> = {
  home: { hash: '#/', kind: 'home' },
  'brand/brief': { hash: '#/brand/brief', kind: 'brand' },
  'brand/style': { hash: '#/brand/style', kind: 'brand' },
  'brand/shortlist': { hash: '#/brand/shortlist', kind: 'brand' },
  'brand/campaign': { hash: '#/brand/campaign', kind: 'brand' },
  'creator/feed': { hash: '#/creator', kind: 'creator' },
  'creator/shortlist': { hash: '#/creator/shortlist', kind: 'creator' },
  'creator/gigs': { hash: '#/creator/gigs', kind: 'creator' },
  'creator/earnings': { hash: '#/creator/earnings', kind: 'creator' },
}
export const STEPS: ReadonlyArray<[RouteId, string]> = [['brand/brief', 'stepBrief'], ['brand/style', 'stepStyle'], ['brand/shortlist', 'stepShortlist'], ['brand/campaign', 'stepCampaign']]

export function routeFromHash(hash: string): RouteId {
  const p = hash.replace(/^#\/?/, '').replace(/\/$/, '')
  if (p === 'creator') return 'creator/feed'
  return (p in ROUTES ? p : 'home') as RouteId
}

let route: RouteId = routeFromHash(location.hash)
if (ROUTES[route].kind === 'brand') store.setLastBrand(route)
const listeners = new Set<() => void>()

addEventListener('hashchange', () => {
  const next = routeFromHash(location.hash)
  const sameCreatorPhone = ROUTES[next].kind === 'creator' && ROUTES[route].kind === 'creator'
  if (next !== route && !sameCreatorPhone) scrollTo(0, 0)
  route = next
  store.setOverlay(null)
  if (ROUTES[next].kind === 'brand') store.setLastBrand(next)
  listeners.forEach((fn) => fn())
})

export const useRoute = (): RouteId => useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn) } }, () => route)

export function go(hash: string) {
  if (location.hash === hash) { store.setOverlay(null); return }
  location.hash = hash
}
