import { fillReveal } from './cards.ts'

export const USE_CASES = ['mira', 'ecou', 'roua', 'siret', 'racoare']

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface Spring1D { p: number; v: number }
function step1D(s: Spring1D, target: number, k: number, c: number, dt: number) {
  const steps = Math.max(4, Math.ceil(dt / 0.004))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    s.v += (-k * (s.p - target) - c * s.v) * h
    s.p += s.v * h
  }
}

export function startReveal(home: HTMLElement): () => void {
  const reveal = home.querySelector<HTMLElement>('.reveal')!
  const cta = home.querySelector<HTMLElement>('.day .btn-ink')!
  const ac = new AbortController()
  const { signal } = ac
  const reduce = reduceMotion()

  let idx = (+(sessionStorage.getItem('roi.uc') ?? 0) || 0) % USE_CASES.length
  let currentId = USE_CASES[idx]
  let wantOpen = false
  let raf = 0
  let last = 0
  let R0 = 0

  const s0: Spring1D = { p: 0, v: 0 }

  const isClosedEnough = () => s0.p < 0.04

  function align() {
    const hero = reveal.querySelector<HTMLElement>('.hero')!
    const act = hero.querySelector<HTMLElement>('.actions')!
    hero.style.translate = ''
    act.style.translate = ''
    const dayH1 = home.querySelector('.day .hero h1')!.getBoundingClientRect()
    const revH1 = hero.querySelector('h1')!.getBoundingClientRect()
    hero.style.translate = `0 ${dayH1.top - revH1.top}px`
    const dayAct = home.querySelector('.day .actions')!.getBoundingClientRect()
    const revAct = act.getBoundingClientRect()
    act.style.translate = `0 ${dayAct.top - revAct.top}px`
  }

  function measureGeometry(id: string) {
    align()
    const hr = home.getBoundingClientRect()
    const tileEl = home.querySelector<HTMLElement>(`.day .tile[data-id="${id}"]`)
    const tile = tileEl && tileEl.offsetWidth > 0 ? tileEl.getBoundingClientRect() : null
    const O = tile
      ? [tile.left + tile.width / 2 - hr.left, tile.top + tile.height / 2 - hr.top]
      : [hr.width * 0.5, hr.height * 0.5]
    const corners: ReadonlyArray<readonly [number, number]> = [[0, 0], [hr.width, 0], [0, hr.height], [hr.width, hr.height]]
    R0 = Math.max(...corners.map(([cx, cy]) => Math.hypot(cx - O[0], cy - O[1]))) + 36
    reveal.style.setProperty('--x0', `${O[0].toFixed(1)}px`)
    reveal.style.setProperty('--y0', `${O[1].toFixed(1)}px`)
    reveal.style.setProperty('--R0', `${R0.toFixed(1)}px`)
  }

  function applyRadii() {
    const r0 = Math.max(0, s0.p * R0)
    reveal.style.setProperty('--r0', `${r0.toFixed(1)}px`)
  }

  function aim(id: string) {
    currentId = id
    fillReveal(reveal, id)
    measureGeometry(id)
  }

  function tick() {
    const now = performance.now()
    const dt = last ? Math.min(0.12, (now - last) / 1000) : 1 / 60
    last = now
    const target = wantOpen ? 1 : 0
    if (wantOpen) {
      step1D(s0, 1, 46, 13.6, dt)
    } else {
      step1D(s0, 0, 340, 36.8, dt)
      if (s0.p * R0 < 0.8 && s0.v <= 0) { s0.p = 0; s0.v = 0 }
    }
    if (s0.p < 0) { s0.p = 0; s0.v = 0 }
    applyRadii()

    const settled = target === 0
      ? s0.p === 0
      : (Math.abs(s0.p - 1) < 0.0015 && Math.abs(s0.v) < 0.01)

    if (settled) {
      s0.p = target
      s0.v = 0
      applyRadii()
      raf = 0
      last = 0
      return
    }
    raf = requestAnimationFrame(tick)
  }

  function kick() {
    if (reduce) return
    if (!raf) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }

  function open(id?: string) {
    if (home.classList.contains('is-influencer')) return
    if (reduce ? !home.classList.contains('is-reveal') : isClosedEnough()) {
      const use = id ?? USE_CASES[idx]
      if (id == null) { idx = (idx + 1) % USE_CASES.length; sessionStorage.setItem('roi.uc', String(idx)) }
      aim(use)
    }
    wantOpen = true
    home.classList.add('is-reveal')
    kick()
  }

  function close() {
    wantOpen = false
    home.classList.remove('is-reveal')
    kick()
  }

  const ro = new ResizeObserver(() => {
    measureGeometry(currentId)
    if (!reduce && (wantOpen || s0.p > 0)) applyRadii()
  })
  ro.observe(home)
  measureGeometry(currentId)
  applyRadii()

  cta.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open() }, { signal })
  cta.addEventListener('pointerleave', close, { signal })
  cta.addEventListener('focus', () => { if (cta.matches(':focus-visible')) open() }, { signal })
  cta.addEventListener('blur', close, { signal })

  if (matchMedia('(hover: none)').matches) {
    home.addEventListener('click', (e) => {
      const tile = (e.target as Element).closest<HTMLElement>('.day .tile[data-id]')
      if (tile && !home.classList.contains('is-reveal')) open(tile.dataset.id)
      else if (!(e.target as Element).closest('a, button')) close()
    }, { signal })
  }

  return () => {
    ac.abort()
    ro.disconnect()
    cancelAnimationFrame(raf)
    home.classList.remove('is-reveal')
  }
}
