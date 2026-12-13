export const STAGGER_MS = 25
const HERO_CLIP = 'ioana-1'
const STACK: ReadonlyArray<readonly [number, number, number]> = [[-34, -20, -7], [30, -28, 6], [-26, 26, 5], [36, 22, -5], [-40, 2, -9], [40, -6, 8], [-14, -34, 3], [14, 34, -4]]
const HALF = 140

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const phone = () => matchMedia('(max-width: 760px)').matches
const PROPS = ['--inf-pad', '--inf-fs', '--slot-h', '--chip-x', '--chip-y']

function tilesOf(home: HTMLElement): HTMLElement[] {
  return [...home.querySelectorAll<HTMLElement>('.day .tile')].filter((t) => t.offsetWidth > 0)
}

function clear(tile: HTMLElement) {
  for (const k of ['--inf-t', '--inf-r', '--inf-z']) tile.style.removeProperty(k)
}

export function placeTiles(home: HTMLElement, on: boolean) {
  for (const k of PROPS) home.style.removeProperty(k)
  if (!on) { for (const t of home.querySelectorAll<HTMLElement>('.day .tile')) clear(t); return }
  const day = home.querySelector<HTMLElement>('.day')!
  const h1 = day.querySelector<HTMLElement>('.hero h1')!
  const slot = day.querySelector<HTMLElement>('.sub-slot')!
  const W = home.clientWidth, small = phone(), reduce = reduceMotion()
  const top = home.getBoundingClientRect().top
  const actions = day.querySelector<HTMLElement>('.actions')!
  const shift = new DOMMatrixReadOnly(getComputedStyle(actions).transform).m42
  const lift = Math.max(0, actions.getBoundingClientRect().top - shift - h1.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(actions).marginTop) || 0))
  const hero = tilesOf(home).find((t) => t.dataset.clip === HERO_CLIP)
  const grow = small && hero ? 109 / hero.offsetWidth : 1.6, f = small ? 0.75 : 1
  const sticker = home.querySelector<HTMLElement>('.inf-sticker')!
  const tilt = (6 * Math.PI) / 180
  const stickerBottom = sticker.offsetTop + sticker.offsetHeight / 2 + (sticker.offsetHeight * Math.cos(tilt) + sticker.offsetWidth * Math.sin(tilt)) / 2

  const h1r = h1.getBoundingClientRect()
  const lh = parseFloat(getComputedStyle(h1).lineHeight)
  const delta = home.classList.contains('is-inf-shown') ? 0 : 2 * lh - h1r.height
  let tx = W * 0.2, ty = h1r.top - top + h1r.height / 2
  if (small) { tx = W / 2 }
  const hw = hero ? hero.offsetWidth * grow : 0, hh = hero ? hero.offsetHeight * grow : 0
  if (small) ty = actions.getBoundingClientRect().bottom - top - shift + delta / 2 - lift + 34 + hh / 2
  else ty = Math.max(ty, stickerBottom + 24 + hh / 2)
  if (reduce) { home.style.setProperty('--chip-x', `${W / 2}px`); home.style.setProperty('--chip-y', `${slot.getBoundingClientRect().top - top + 52}px`); return }

  home.style.setProperty('--slot-h', `${lift}px`)
  home.style.setProperty('--chip-x', `${small ? tx : tx + hw / 2 - 12}px`)
  home.style.setProperty('--chip-y', `${ty - hh / 2 + 10}px`)
  if (!small) {
    const pad = Math.round(tx + HALF + 32)
    home.style.setProperty('--inf-pad', `${pad}px`)
    home.style.setProperty('--inf-fs', `${Math.round(Math.min(80, (W - pad - 48) / 7.7))}px`)
  }

  const info = tilesOf(home).map((tile) => {
    const x = tile.offsetLeft + tile.offsetWidth / 2, y = tile.offsetTop + tile.offsetHeight / 2
    const rot = parseFloat(getComputedStyle(tile).getPropertyValue('--rot')) || 0
    return { tile, dx: tx - x, dy: ty - y, rot, hero: tile === hero }
  })
  const rank = [...info].sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))
  let slotNo = 0
  for (const i of info) {
    let ox = 0, oy = 0, tilt = 0, scale = 1, z = 0
    if (i.hero) { scale = grow; z = 20 } else { [ox, oy, tilt] = STACK[slotNo % STACK.length]; slotNo++; z = slotNo; ox *= f; oy *= f }
    const k = ((i.rot + tilt) * Math.PI) / 180, vx = i.dx + ox, vy = i.dy + oy
    const lx = vx * Math.cos(-k) - vy * Math.sin(-k), ly = vx * Math.sin(-k) + vy * Math.cos(-k)
    i.tile.style.setProperty('--inf-t', `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) scale(${scale})`)
    i.tile.style.setProperty('--inf-r', `${tilt}deg`)
    i.tile.style.setProperty('--inf-z', String(z))
    i.tile.style.setProperty('--d', String(rank.indexOf(i)))
  }
}

export function watchResize(home: HTMLElement, on: () => boolean): () => void {
  const ac = new AbortController()
  addEventListener('resize', () => { if (on()) placeTiles(home, true) }, { signal: ac.signal })
  return () => ac.abort()
}
