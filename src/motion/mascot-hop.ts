const HOP_MS = 600
const ARC = 40
const SPRING = 'cubic-bezier(0.34, 1.7, 0.5, 1)'
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function hop(corner: HTMLElement, mascot: HTMLElement) {
  const a = corner.getBoundingClientRect(), b = mascot.getBoundingClientRect()
  const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2)
  const s = corner.offsetWidth / (mascot.offsetWidth || 1)
  mascot.animate([
    { translate: `${dx}px ${dy}px`, scale: s, rotate: '9deg' },
    { translate: '0px 0px', scale: 1, rotate: '-4deg' },
  ], { duration: HOP_MS, easing: SPRING })
  mascot.animate([
    { transform: 'translateY(0)', easing: 'cubic-bezier(0.25, 0.6, 0.4, 1)' },
    { transform: `translateY(${-ARC}px)`, offset: 0.4, easing: 'cubic-bezier(0.6, 0, 0.75, 0.4)' },
    { transform: 'translateY(0)' },
  ], { duration: HOP_MS })
}

export function watchEmpty(wrap: HTMLElement, host: HTMLElement): () => void {
  const corner = wrap.querySelector<HTMLElement>('.m-deck')
  if (!corner) return () => {}
  const present = () => !!host.querySelector('.deck-empty')
  let was = present()
  if (was) wrap.dataset.empty = ''
  const back = () => {
    corner.classList.remove('is-back'); void corner.offsetWidth
    corner.classList.add('is-back')
    corner.addEventListener('animationend', () => corner.classList.remove('is-back'), { once: true })
  }
  const mo = new MutationObserver(() => {
    const now = present()
    if (now === was) return
    was = now
    if (now) {
      const m = host.querySelector<HTMLElement>('.deck-empty .m-hop')
      if (m && !reduceMotion()) hop(corner, m)
      wrap.dataset.empty = ''
    } else {
      delete wrap.dataset.empty
      if (!reduceMotion()) back()
    }
  })
  mo.observe(host, { childList: true })
  return () => { mo.disconnect(); delete wrap.dataset.empty; corner.classList.remove('is-back') }
}
