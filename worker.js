import { DurableObject } from 'cloudflare:workers'

const MAX_BODY = 8 * 1024
const MAX_LIST = 40

const emptyState = (resets = 0, v = 0) => ({ v, resets, invite: null, deliveries: [], reviews: [] })

function offerTerms(offer) {
  if (!offer || !Number.isInteger(offer.price) || offer.price < 1 || offer.price > 500
    || !Number.isInteger(offer.posts) || offer.posts < 1 || offer.posts > 500000
    || !Number.isInteger(offer.perCreator) || offer.perCreator < 1 || offer.perCreator > 50
    || typeof offer.deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(offer.deadline)
    || !Number.isFinite(Date.parse(offer.deadline)) || typeof offer.usageRights !== 'boolean'
    || !['own-account', 'brand-page'].includes(offer.deliverable)
    || !Array.isArray(offer.platforms) || !offer.platforms.length || offer.platforms.length > 3
    || !offer.platforms.every(p => ['reels', 'tiktok', 'shorts'].includes(p))) return undefined
  const { price, posts, perCreator, deadline, usageRights, platforms, deliverable } = offer
  return { price, posts, perCreator, deadline, usageRights, platforms, deliverable }
}

export class DemoRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY CHECK (id = 1), body TEXT NOT NULL)')
  }

  read() {
    const row = [...this.ctx.storage.sql.exec('SELECT body FROM room WHERE id = 1')][0]
    if (!row) return emptyState()
    try { return { ...emptyState(), ...JSON.parse(row.body) } } catch { return emptyState() }
  }

  write(state) {
    this.ctx.storage.sql.exec('INSERT INTO room (id, body) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body', JSON.stringify(state))
  }

  async fetch(request) {
    const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers })
    if (request.method === 'GET') return json(this.read())
    if (request.method !== 'POST') return json({ error: 'method' }, 405)
    const raw = await request.text()
    if (raw.length > MAX_BODY) return json({ error: 'too large' }, 413)
    let op
    try { op = JSON.parse(raw) } catch { return json({ error: 'json' }, 400) }
    if (!op || typeof op !== 'object') return json({ error: 'op' }, 400)
    const state = this.read()
    const next = { ...state, v: state.v + 1 }
    if (op.op === 'invite') {
      next.invite = { at: Date.now(), offer: offerTerms(op.offer), n: Math.max(0, Math.min(1e6, Number(op.n) || 0)) }
    } else if (op.op === 'deliver') {
      next.deliveries = [...state.deliveries, { ...(typeof op.item === 'object' && op.item ? op.item : {}), at: Date.now() }].slice(-MAX_LIST)
    } else if (op.op === 'review') {
      next.reviews = [...state.reviews, { id: String(op.id ?? '').slice(0, 64), verdict: String(op.verdict ?? '').slice(0, 32), at: Date.now() }].slice(-MAX_LIST)
    } else if (op.op === 'reset') {
      Object.assign(next, emptyState(state.resets + 1, next.v))
    } else {
      return json({ error: 'op' }, 400)
    }
    this.write(next)
    return json(next)
  }
}

async function matching(request, env, path) {
  const post = path === '/api/campaigns' || path === '/api/feedback'
  if (request.method !== (post ? 'POST' : 'GET')) return new Response(null, { status: 405 })
  const noCache = { 'Cache-Control': 'no-store' }
  if (!env.ML_ORIGIN) return new Response(null, { status: path === '/api/clips' ? 204 : 404, headers: noCache })
  const base = new URL(env.ML_ORIGIN)
  const local = base.protocol === 'http:' && base.hostname === '127.0.0.1'
  if (base.protocol !== 'https:' && !local) return new Response(null, { status: 503 })
  const headers = new Headers()
  if (env.ML_TOKEN) headers.set('Authorization', 'Bearer ' + env.ML_TOKEN)
  const media = path.startsWith('/media/')
  if (media && request.headers.has('Range')) headers.set('Range', request.headers.get('Range'))
  let body
  if (post) {
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return new Response(null, { status: 415 })
    if (Number(request.headers.get('Content-Length')) > MAX_BODY) return new Response(null, { status: 413 })
    body = await request.text()
    if (body.length > MAX_BODY) return new Response(null, { status: 413 })
    headers.set('Content-Type', 'application/json')
  }
  try {
    const upstream = await fetch(new URL(path, base), { method: request.method, headers, body, redirect: 'manual' })
    if (!upstream.ok) return new Response(null, { status: upstream.status >= 400 ? upstream.status : 502, headers: noCache })
    const out = new Headers(noCache)
    out.set('Content-Type', media ? 'video/mp4' : 'application/json')
    out.set('X-Content-Type-Options', 'nosniff')
    if (media) for (const key of ['Accept-Ranges', 'Content-Range', 'Content-Length']) {
      if (upstream.headers.has(key)) out.set(key, upstream.headers.get(key))
    }
    return new Response(upstream.body, { status: upstream.status, headers: out })
  } catch {
    return new Response(null, { status: 502, headers: noCache })
  }
}

async function movieResponse(request, response) {
  response.headers.set('Accept-Ranges', 'bytes')
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '')
  if (request.method !== 'GET' || response.status !== 200 || !range || !(range[1] || range[2])) return response
  const validator = request.headers.get('If-Range')
  if (validator && validator !== response.headers.get('ETag')) return response

  const blob = response.headers.has('Content-Length') ? null : await response.blob()
  const size = blob?.size ?? Number(response.headers.get('Content-Length'))
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
  if (start > end || start >= size) {
    if (!blob) await response.body.cancel()
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
  }

  const headers = response.headers
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  headers.set('Content-Length', String(end - start + 1))
  if (blob) return new Response(blob.slice(start, end + 1), { status: 206, headers })

  const { readable, writable } = new FixedLengthStream(end - start + 1)
  let offset = 0
  const slice = new TransformStream({
    transform(chunk, controller) {
      const after = offset + chunk.byteLength
      if (after > start) controller.enqueue(chunk.subarray(Math.max(0, start - offset), end - offset + 1))
      offset = after
      if (offset > end) controller.terminate()
    },
  })
  void response.body.pipeThrough(slice).pipeTo(writable).catch(() => {})
  return new Response(readable, { status: 206, headers })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (env.LEGACY_HOST && env.CANONICAL_HOST && url.hostname === env.LEGACY_HOST) {
      url.hostname = env.CANONICAL_HOST
      return Response.redirect(url.toString(), 302)
    }
    if (url.hostname === 'www.matrimoniale-influenceri.ro') {
      url.hostname = 'matrimoniale-influenceri.ro'
      return Response.redirect(url.toString(), 302)
    }

    if (url.pathname === '/__auth' || url.pathname === '/__logout') return Response.redirect(`${url.origin}/`, 302)

    if (url.pathname === '/api/demo') {
      if (request.method !== 'GET' && request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
      const room = env.DEMO.get(env.DEMO.idFromName('demo'))
      return room.fetch(request)
    }
    if (['/api/clips', '/api/campaigns', '/api/feedback', '/demo/creators.json'].includes(url.pathname)
      || /^\/media\/clips\/[\w-]{1,128}$/.test(url.pathname)) return matching(request, env, url.pathname)
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })

    const resp = await env.ASSETS.fetch(request)
    const out = new Response(resp.body, resp)
    out.headers.set('X-Robots-Tag', 'noindex, nofollow')
    if (url.pathname === '/roi-Zumzet.pptx' && out.ok) {
      out.headers.set('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation')
      out.headers.set('Content-Disposition', 'attachment; filename="roi-Zumzet.pptx"')
      out.headers.set('X-Content-Type-Options', 'nosniff')
    }
    if (url.pathname === '/roi-demo.mp4') return movieResponse(request, out)
    return out
  },
}
