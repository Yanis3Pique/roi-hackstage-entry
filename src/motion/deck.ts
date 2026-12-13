import { DT_CAP, EASE_OUT, EXIT_CAP_MS, EXIT_MIN_V, KEY_V, REWIND_MS, REWIND_STAGGER_MS, SPRING_BACK, SPRING_EXIT, stepSpring } from './springs.ts'

export type Dir = 'left' | 'right' | 'up'
export interface RewindEntry { id: string; dir: Dir }
export interface DeckOptions {
  host: HTMLElement
  ids: string[]
  render: (id: string) => string
  onCommit: (id: string, dir: Dir) => void
  onTap?: (id: string) => void
  allowUp?: boolean
  empty?: () => string
}
export interface Deck {
  suggest(id: string | null): void
  swipe(dir: Dir): void
  restore(id: string, dir: Dir): void
  rewind(entries: RewindEntry[]): void
  readonly top: string | undefined
  stop(): void
}

interface Slot {
  id: string; el: HTMLElement; x: number; y: number; raf: number; gone?: boolean
  st: { yes: HTMLElement | null; no: HTMLElement | null; up: HTMLElement | null }
}
interface DragState { s: Slot; id: number; ox: number; oy: number; sx: number; sy: number; t0: number; moved: number; samples: Array<[number, number, number]> }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function createDeck({ host, ids, render, onCommit, onTap, allowUp = false, empty }: DeckOptions): Deck {
  const DEPTH = 3
  const queue = [...ids]
  const slots: Slot[] = []
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const ac = new AbortController()
  const { signal } = ac
  let drag: DragState | null = null
  let rewinding = false
  let tapped: string | null = null
  let stopped = false
  const reduce = reduceMotion()
  const live = () => slots.filter((s) => !s.gone)
  const STEP = 7
  const stackT = (i: number) => (i === 0 ? 'none' : `translate3d(0, ${i * STEP}px, 0) scale(${1 - i * 0.05})`)

  function fill() {
    for (let i = live().length; i < Math.min(DEPTH, queue.length); i++) {
      const el = document.createElement('div')
      el.className = 'slot'; el.dataset.id = queue[i]
      el.innerHTML = render(queue[i])
      el.style.transform = stackT(i + 1)
      el.style.opacity = '0'
      host.prepend(el)
      slots.push({ id: queue[i], el, x: 0, y: 0, raf: 0, st: { yes: el.querySelector('.stamp.yes'), no: el.querySelector('.stamp.no'), up: el.querySelector('.stamp.super') } })
    }
    void host.offsetWidth
  }
  function layout() {
    live().forEach((s, i) => {
      s.el.style.zIndex = String(10 - i)
      s.el.classList.toggle('is-top', i === 0)
      s.el.style.opacity = ''
      if (i > 0 || (!s.raf && drag?.s !== s)) { s.el.classList.remove('is-live'); s.el.style.transform = i === 0 && (s.x || s.y) ? s.el.style.transform : stackT(i) }
    })
    if (!queue.length && !host.querySelector('.deck-empty') && empty) host.insertAdjacentHTML('beforeend', empty())
  }
  function setXY(s: Slot, x: number, y: number) {
    s.x = x; s.y = y
    const w = s.el.offsetWidth || 1, h = s.el.offsetHeight || 1
    s.el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${(x / w) * 12}deg)`
    if (s.gone) return
    const up = allowUp && -y > Math.abs(x) ? clamp01(-y / (h * 0.2)) : 0
    if (s.st.yes) s.st.yes.style.opacity = String(up ? 0 : clamp01(x / (w * 0.28)))
    if (s.st.no) s.st.no.style.opacity = String(up ? 0 : clamp01(-x / (w * 0.28)))
    if (s.st.up) s.st.up.style.opacity = String(up)
    const next = live()[1]
    if (next) {
      const p = clamp01(Math.max(Math.abs(x) / (w * 0.45), allowUp ? -y / (h * 0.35) : 0))
      next.el.classList.add('is-live')
      next.el.style.transform = `translate3d(0, ${STEP * (1 - p)}px, 0) scale(${0.95 + 0.05 * p})`
    }
  }
  function clipRect(el: HTMLElement) {
    let l = 0, t = 0, r = innerWidth, b = innerHeight
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (/hidden|clip|auto|scroll/.test(cs.overflowX + cs.overflowY)) {
        const rc = a.getBoundingClientRect()
        l = Math.max(l, rc.left); t = Math.max(t, rc.top); r = Math.min(r, rc.right); b = Math.min(b, rc.bottom)
      }
    }
    return { l, t, r, b }
  }
  function exitTarget(s: Slot, dir: Dir, vy: number) {
    const w = s.el.offsetWidth, h = s.el.offsetHeight, pad = 0.35 * Math.max(w, h) + 24
    const c = clipRect(host), hr = host.getBoundingClientRect()
    return {
      tx: dir === 'right' ? c.r - hr.left + pad : dir === 'left' ? c.l - hr.right - pad : s.x,
      ty: dir === 'up' ? c.t - hr.bottom - pad : s.y + vy * 0.12,
    }
  }
  function springTo(s: Slot, tx: number, ty: number, vx: number, vy: number, { k, c, done, until }: { k: number; c: number; done?: () => void; until?: (x: number, y: number) => boolean }) {
    cancelAnimationFrame(s.raf)
    s.el.classList.add('is-live')
    let last = 0
    const frame = () => {
      const now = performance.now()
      const dt = last ? Math.min(DT_CAP, (now - last) / 1000) : 1 / 60
      last = now
      const n = stepSpring({ x: s.x, y: s.y, vx, vy }, tx, ty, k, c, dt)
      const { x, y } = n
      vx = n.vx; vy = n.vy
      setXY(s, x, y)
      if (until ? until(x, y) : Math.abs(x - tx) < 0.4 && Math.abs(y - ty) < 0.4 && Math.abs(vx) < 8 && Math.abs(vy) < 8) {
        s.raf = 0
        if (!s.gone) { setXY(s, tx, ty); s.el.style.transform = 'none'; s.el.classList.remove('is-live') }
        done?.()
        return
      }
      s.raf = requestAnimationFrame(frame)
    }
    s.raf = requestAnimationFrame(frame)
  }
  function commit(s: Slot, dir: Dir, vx: number, vy: number, minV = EXIT_MIN_V) {
    s.gone = true
    queue.shift()
    s.el.classList.remove('is-top')
    s.el.classList.add('is-gone')
    for (const st of Object.values(s.st)) if (st) st.style.opacity = st === s.st[dir === 'right' ? 'yes' : dir === 'left' ? 'no' : 'up'] ? '1' : '0'
    if (reduce) {
      s.el.style.transition = 'opacity .16s linear'
      s.el.style.opacity = '0'
      const id = setTimeout(() => { timers.delete(id); s.el.remove() }, 200)
      timers.add(id)
    } else {
      if (dir === 'right') vx = Math.max(vx, minV)
      if (dir === 'left') vx = Math.min(vx, -minV)
      if (dir === 'up') vy = Math.min(vy, -minV)
      const out = exitTarget(s, dir, vy)
      const axis = dir === 'up' ? 'y' : 'x'
      const from = s[axis], end = out[axis === 'x' ? 'tx' : 'ty'], sign = Math.sign(end - from) || 1
      const edge = Math.max(0, Math.abs(end - from) - (0.35 * Math.max(s.el.offsetWidth, s.el.offsetHeight) + 24))
      const aim = from + sign * Math.max(Math.abs(end - from), 2.5 * edge)
      const tx = axis === 'x' ? aim : out.tx, ty = axis === 'y' ? aim : out.ty
      const t0 = performance.now()
      springTo(s, tx, ty, vx, vy, { ...SPRING_EXIT, until: (x, y) => sign * ((axis === 'x' ? x : y) - end) > -12 || performance.now() - t0 > EXIT_CAP_MS, done: () => s.el.remove() })
    }
    const next = live()[0]
    if (next) { cancelAnimationFrame(next.raf); next.raf = 0; next.el.classList.remove('is-live') }
    onCommit(s.id, dir)
    fill()
    layout()
  }
  function velocity(samples: Array<[number, number, number]>): [number, number] {
    const now = performance.now()
    const recent = samples.filter(([t0]) => now - t0 < 100)
    if (recent.length < 2) return [0, 0]
    const [t1, x1, y1] = recent[0], [t2, x2, y2] = recent[recent.length - 1]
    const dt = (t2 - t1) / 1000
    return dt > 0.008 ? [(x2 - x1) / dt, (y2 - y1) / dt] : [0, 0]
  }

  const down = (e: PointerEvent) => {
    tapped = null
    if (rewinding) return
    const s = live()[0]
    const target = e.target as Element
    if (!s || !s.el.contains(target) || e.button > 0 || target.closest('button, a')) return
    cancelAnimationFrame(s.raf); s.raf = 0
    s.el.classList.add('is-live')
    const now = performance.now()
    drag = { s, id: e.pointerId, ox: e.clientX - s.x, oy: e.clientY - s.y, sx: e.clientX, sy: e.clientY, t0: now, moved: 0, samples: [[now, s.x, s.y]] }
    try { s.el.setPointerCapture(e.pointerId) } catch {}
  }
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    const x = e.clientX - drag.ox, y = e.clientY - drag.oy
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy))
    drag.samples.push([performance.now(), x, y])
    if (drag.samples.length > 12) drag.samples.shift()
    setXY(drag.s, x, y)
  }
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    const d = drag, s = d.s
    drag = null
    const [vx, vy] = velocity(d.samples)
    const w = s.el.offsetWidth, h = s.el.offsetHeight
    if (d.moved < 6 && performance.now() - d.t0 < 450) {
      s.el.classList.remove('is-live')
      if (e.type === 'pointerup') tapped = s.id
      return
    }
    let dir: Dir | null = null
    if (e.type === 'pointerup') {
      if (allowUp && -s.y > Math.abs(s.x) && (s.y < -h * 0.2 || (vy < -700 && s.y < -24))) dir = 'up'
      else if (s.x > w * 0.32 || (vx > 700 && s.x > 24)) dir = 'right'
      else if (s.x < -w * 0.32 || (vx < -700 && s.x < -24)) dir = 'left'
    }
    if (dir) commit(s, dir, vx, vy)
    else {
      const next = live()[1]
      if (next) { next.el.classList.remove('is-live'); next.el.style.transform = stackT(1) }
      if (reduce) { setXY(s, 0, 0); s.el.style.transform = 'none'; s.el.classList.remove('is-live') }
      else springTo(s, 0, 0, vx, vy, SPRING_BACK)
    }
  }
  host.addEventListener('pointerdown', down, { signal })
  host.addEventListener('pointermove', move, { signal })
  host.addEventListener('pointerup', up, { signal })
  host.addEventListener('pointercancel', up, { signal })
  host.addEventListener('click', () => { const id = tapped; tapped = null; if (id != null) onTap?.(id) }, { signal })
  host.addEventListener('dragstart', (e) => e.preventDefault(), { signal })
  host.addEventListener('contextmenu', (e) => { if ((e.target as Element).closest('.slot')) e.preventDefault() }, { signal })

  fill(); layout()
  return {
    suggest(id) {
      if (stopped || drag || rewinding || queue[0] === id) return
      const index = id === null ? -1 : queue.indexOf(id)
      if (id === null) queue.length = 0
      else if (index > 0) queue.unshift(...queue.splice(index, 1))
      else return
      for (let i = slots.length - 1; i >= 0; i--) {
        if (slots[i].gone) continue
        cancelAnimationFrame(slots[i].raf)
        slots[i].el.remove()
        slots.splice(i, 1)
      }
      fill()
      layout()
    },
    swipe(dir) {
      const s = live()[0]
      if (!s || drag || rewinding) return
      cancelAnimationFrame(s.raf); s.raf = 0
      commit(s, dir, dir === 'right' ? KEY_V : dir === 'left' ? -KEY_V : 0, dir === 'up' ? -KEY_V : 0, KEY_V)
    },
    restore(id, dir) {
      if (stopped || drag || rewinding) return
      host.querySelector('.deck-empty')?.remove()
      for (let i = slots.length - 1; i >= 0; i--) if (!slots[i].gone) { cancelAnimationFrame(slots[i].raf); slots[i].el.remove(); slots.splice(i, 1) }
      queue.unshift(id)
      fill(); layout()
      const s = live()[0]
      if (!s) return
      s.el.style.opacity = '1'
      const { tx, ty } = exitTarget(s, dir, 0)
      const x0 = dir === 'up' ? 0 : tx, y0 = dir === 'up' ? ty : 0
      s.el.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: `translate3d(${x0}px, ${y0}px, 0) rotate(${(x0 / s.el.offsetWidth) * 12}deg)` }, { transform: 'translate3d(0px, 0px, 0) rotate(0deg)' }],
      { duration: reduce ? 200 : REWIND_MS, easing: EASE_OUT, fill: 'backwards' })
    },
    rewind(entries) {
      if (!entries.length || stopped) return
      const emptyEl = host.querySelector<HTMLElement>('.deck-empty')
      if (emptyEl) emptyEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease', fill: 'forwards' }).finished.then(() => emptyEl.remove(), () => {})
      queue.length = 0
      queue.push(...entries.map((e) => e.id))
      const from = new Map(entries.map((e) => [e.id, e.dir]))
      rewinding = true
      fill(); layout()
      const shown = live()
      const runs = shown.map((s, i) => {
        s.el.classList.add('is-live'); s.el.style.opacity = '1'
        const dir = from.get(s.id)!
        const { tx, ty } = exitTarget(s, dir, 0)
        const x0 = dir === 'up' ? 0 : tx, y0 = dir === 'up' ? ty : 0
        const end = i === 0 ? 'translate3d(0px, 0px, 0) rotate(0deg)' : stackT(i)
        s.el.style.transform = i === 0 ? 'none' : stackT(i)
        const frames = reduce ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ transform: `translate3d(${x0}px, ${y0}px, 0) rotate(${(x0 / s.el.offsetWidth) * 12}deg)` }, { transform: end }]
        return s.el.animate(frames, { duration: reduce ? 200 : REWIND_MS, delay: reduce ? 0 : (shown.length - 1 - i) * REWIND_STAGGER_MS, easing: EASE_OUT, fill: 'backwards' }).finished
      })
      Promise.all(runs).then(() => { if (stopped) return; rewinding = false; live().forEach((s) => s.el.classList.remove('is-live')) }, () => {})
    },
    get top() { return live()[0]?.id },
    stop() {
      stopped = true
      ac.abort()
      slots.forEach((s) => cancelAnimationFrame(s.raf))
      timers.forEach(clearTimeout); timers.clear()
      host.replaceChildren()
    },
  }
}
