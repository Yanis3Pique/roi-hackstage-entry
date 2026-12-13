import * as D from '../data.ts'
import { t } from '../i18n.ts'
import { iconSvg } from '../icons.tsx'
import { store } from '../store.ts'
import type { FeedItem } from '../store.ts'
import { barRatios, campaignNumbers } from '../derive.ts'
import { EASE_OUT } from './springs.ts'
import { ago, changeText, esc, feedItemHtml } from './cards.ts'

export const FEED_GAP = 2500, AUTO_AFTER = 5000, FEED_MAX = 14
const SLIDE_MS = 380, SLIDE_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'
const ROLL_MS = 1200
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function paintBars(view: HTMLElement, p = 1) {
  const ratio = barRatios(campaignNumbers(store.get()))
  view.querySelectorAll<HTMLElement>('[data-bar]').forEach((el) => { el.style.transform = `scaleX(${clamp01(ratio[el.dataset.bar!] * p).toFixed(4)})` })
}

export function approveItem(id: string, how: 'approved' | 'auto' | 'changes') {
  const next = store.approve(id, how)
  if (!next) return
  const li = document.querySelector<HTMLElement>(`#feed [data-item="${next.id}"]`)
  if (!li) return
  const fresh = Object.assign(document.createElement('template'), { innerHTML: feedItemHtml(next, false) }).content.firstElementChild!
  li.className = fresh.className
  li.replaceChildren(...fresh.childNodes)
}

export function openChangeRequest(id: string) {
  const it = store.get().dashboard.feed.find((x) => x.id === id)
  const fa = document.querySelector<HTMLElement>(`#feed [data-item="${id}"] .fa`)
  if (!it || !fa) return
  fa.closest('.fi')?.classList.add('is-cr')
  fa.innerHTML = `<p class="cr-text" data-testid="cr-text">${esc(changeText(it))}</p><span class="cr-btns"><button type="button" class="btn btn-light" data-act="changes-send" data-id="${id}">${iconSvg('send', 13, 2)}${t('crSend')}</button><button type="button" class="btn btn-link" data-act="changes-cancel" data-id="${id}">${t('cancel')}</button></span>`
}
export function closeChangeRequest(id: string) {
  const it = store.get().dashboard.feed.find((x) => x.id === id)
  const li = document.querySelector<HTMLElement>(`#feed [data-item="${id}"]`)
  if (!it || !li) return
  const fresh = Object.assign(document.createElement('template'), { innerHTML: feedItemHtml(it, false) }).content.firstElementChild!
  li.classList.remove('is-cr')
  li.replaceChildren(...fresh.childNodes)
}

export interface CampaignHooks { onSpin(): void; onRolled(): void }

export function startCampaign(view: HTMLElement, { onSpin, onRolled }: CampaignHooks): () => void {
  const feed = view.querySelector<HTMLElement>('#feed')!
  const card = view.querySelector<HTMLElement>('.feed-card')!
  const more = view.querySelector<HTMLButtonElement>('#feed-more')!
  const ac = new AbortController()
  const { signal } = ac
  let timer: ReturnType<typeof setInterval> | undefined, raf = 0, leave: ReturnType<typeof setTimeout> | undefined
  let held: string[] = []
  const dash = () => store.get().dashboard

  const rowH = () => parseFloat(getComputedStyle(feed).getPropertyValue('--row-h')) || 136
  const paintEdge = () => feed.classList.toggle('has-more', feed.scrollHeight - feed.scrollTop - feed.clientHeight > 1)
  const place = () => {
    const rows = [...feed.querySelectorAll<HTMLElement>('.fi')]
    rows.forEach((li, i) => li.style.setProperty('--i', String(i)))
    feed.style.setProperty('--n', String(rows.length))
    return rows
  }
  const drawFeed = () => { const f = dash().feed; feed.innerHTML = f.length ? f.map((it) => feedItemHtml(it, false)).join('') : `<li class="feed-empty">${t('feedEmpty')}</li>`; place(); paintEdge() }
  const insert = (items: FeedItem[]) => {
    const h = rowH(), old = new Set(feed.querySelectorAll('.fi'))
    const wasEmpty = !!feed.querySelector('.feed-empty')
    feed.querySelector('.feed-empty')?.remove()
    feed.insertAdjacentHTML('afterbegin', items.map((it) => feedItemHtml(it, true)).join(''))
    while (feed.querySelectorAll('.fi').length > FEED_MAX) feed.querySelector('.fi:last-of-type')?.remove()
    const rows = place()
    const added = items.length * h
    const keep = feed.scrollTop > 1 && !wasEmpty
    if (keep) feed.scrollTop += added
    paintEdge()
    if (reduceMotion() || keep) return
    const timing: KeyframeAnimationOptions = { duration: SLIDE_MS, easing: SLIDE_EASE, fill: 'backwards' }
    const y = (i: number) => `translateY(${i * h}px)`
    rows.forEach((li, i) => {
      if (old.has(li)) li.animate([{ transform: y(i - items.length) }, { transform: y(i) }], timing)
      else li.animate([{ transform: y(i - 1), opacity: 0 }, { opacity: 1, offset: 0.6 }, { transform: y(i), opacity: 1 }], timing)
    })
  }
  const holding = () => card.matches(':hover') || card.contains(document.activeElement)
  const paintMore = () => { more.hidden = !held.length; if (held.length) more.textContent = t('feedMore', { n: held.length }) }
  const flush = () => {
    clearTimeout(leave)
    if (!held.length) return
    const now = dash().feed
    const items = held.map((id) => now.find((it) => it.id === id)).filter((it): it is FeedItem => !!it)
    held = []
    paintMore()
    insert(items)
  }
  const release = () => { clearTimeout(leave); leave = setTimeout(() => { if (!holding()) flush() }, 300) }
  feed.addEventListener('scroll', paintEdge, { signal, passive: true })
  addEventListener('resize', paintEdge, { signal })
  card.addEventListener('pointerenter', () => clearTimeout(leave), { signal })
  card.addEventListener('pointerleave', release, { signal })
  card.addEventListener('focusout', release, { signal })
  more.addEventListener('click', () => { flush(); more.blur() }, { signal })

  const tick = () => {
    const shown = new Set([...feed.querySelectorAll<HTMLElement>('[data-item]')].map((el) => el.dataset.item))
    const fresh = dash().feed.filter((it) => !shown.has(it.id) && !held.includes(it.id))
    if (fresh.length) {
      if (holding()) { held = [...fresh.map((it) => it.id), ...held].slice(0, FEED_MAX); paintMore() } else insert(fresh)
    }
    feed.querySelectorAll<HTMLElement>('[data-at]').forEach((el) => { el.textContent = ago(+el.dataset.at!) })
  }
  const start = () => {
    drawFeed()
    timer = setInterval(tick, 250)
  }
  store.seedDeliveries()

  if (!dash().started && !reduceMotion()) {
    paintBars(view, 0)
    let t0 = 0
    const step = (now: number) => {
      if (!t0) { t0 = now; onSpin() }
      const p = Math.min(1, (now - t0) / ROLL_MS)
      paintBars(view, 1 - Math.pow(1 - p, 3))
      if (p < 1) { raf = requestAnimationFrame(step); return }
      store.markStarted(); onRolled(); start()
    }
    drawFeed()
    raf = requestAnimationFrame(step)
  } else {
    store.markStarted(); onRolled()
    start()
  }
  return () => {
    ac.abort()
    clearInterval(timer); cancelAnimationFrame(raf); clearTimeout(leave)
    feed.replaceChildren(); feed.classList.remove('has-more'); feed.style.removeProperty('--n')
    more.hidden = true; more.textContent = ''
  }
}
