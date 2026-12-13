import type { Brief } from './store.ts'
import { store } from './store.ts'
import { t } from './i18n.ts'
import { toast } from './toast.ts'
import * as D from './data.ts'

type Offer = Pick<Brief, 'price' | 'posts' | 'deadline' | 'platforms' | 'deliverable' | 'perCreator' | 'usageRights'>

export interface DemoState {
  v: number
  resets: number
  invite: { at: number; n: number; offer?: Offer } | null
  deliveries: Array<{ id: string; creatorId: string; img: string; posts: number; gig?: string; at: number }>
  reviews: Array<{ id: string; verdict: string; at: number }>
}
export type DemoOp = { op: 'invite'; at: number; n: number; offer: Offer } | { op: 'deliver'; item: unknown } | { op: 'review'; id: string; verdict: string } | { op: 'reset' }

const API = '/api/demo'
const POLL_MS = 2000
const RESETS_KEY = 'roi-sync-resets'

let started = false
let channel: BroadcastChannel | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let seenResets: number | null = (() => { try { const v = localStorage.getItem(RESETS_KEY); return v === null ? null : Number(v) } catch { return null } })()
let last: DemoState | null = null

export const getDemo = (): DemoState | null => last

const listeners = new Set<(s: DemoState) => void>()
export const onDemo = (fn: (s: DemoState) => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }

function remember(n: number) {
  seenResets = n
  try { localStorage.setItem(RESETS_KEY, String(n)) } catch {}
}

function adopt(s: DemoState) {
  if (last && s.v < last.v) return
  last = s
  if (seenResets === null) remember(s.resets)
  else if (s.resets > seenResets) { remember(s.resets); store.reset() }
  if (s.invite && store.receiveInvite(s.invite.at, s.invite.offer) && location.hash.startsWith('#/creator')) {
    toast(t('invitedToast', { brand: D.hero.brand }))
  }
  for (const d of s.deliveries ?? []) store.receiveDelivery(d)
  if (s.reviews?.length) {
    const got = store.receiveReviews(s.reviews)
    if (got) toast(t(got === 'changes' ? 'changesToast' : 'approvedToast', { brand: D.campaignById.pachetel.brand }))
  }
  listeners.forEach((fn) => fn(s))
}

async function pull() {
  try {
    const r = await fetch(API, { headers: { accept: 'application/json' }, cache: 'no-store' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return
    adopt(await r.json() as DemoState)
  } catch {}
}

export async function postOp(op: DemoOp): Promise<DemoState | null> {
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(op) })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) throw new Error('no server')
    const s = await r.json() as DemoState
    if (op.op === 'reset') remember(s.resets)
    adopt(s)
    channel?.postMessage(s)
    return s
  } catch {
    const base = { v: (last?.v ?? 0) + 1, resets: seenResets ?? 0, invite: last?.invite ?? null, deliveries: [], reviews: [] }
    if (op.op === 'invite') channel?.postMessage({ ...base, invite: { at: op.at, n: op.n, offer: op.offer } } satisfies DemoState)
    else if (op.op === 'deliver') channel?.postMessage({ ...base, deliveries: [{ ...(op.item as DemoState['deliveries'][number]), at: Date.now() }] } satisfies DemoState)
    else if (op.op === 'review') channel?.postMessage({ ...base, reviews: [{ id: op.id, verdict: op.verdict, at: Date.now() }] } satisfies DemoState)
    return null
  }
}

function loop() {
  clearTimeout(timer)
  if (document.visibilityState === 'visible') void pull()
  timer = setTimeout(loop, POLL_MS)
}

export function startSync() {
  if (started || typeof document === 'undefined') return
  started = true
  try {
    channel = new BroadcastChannel('roi-demo')
    channel.onmessage = (e: MessageEvent) => { if (e.data && typeof e.data === 'object') adopt(e.data as DemoState) }
  } catch {}
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loop() })
  loop()
}
