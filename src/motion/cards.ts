import * as D from '../data.ts'
import type { Campaign } from '../data.ts'
import { coverSvg } from '../art/covers.ts'
import { mascotSvg } from '../art/mascot.ts'
import { getArt } from '../prefs.ts'
import { iconSvg, PLATFORM } from '../icons.tsx'
import { eur, date, t, tr, num } from '../i18n.ts'
import { store } from '../store.ts'
import type { FeedItem } from '../store.ts'
import { campaignView, dealOf, myMatch, rosterMatch, termList, whyYou } from '../derive.ts'

export const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

let uid = 0
export const nextUid = (p = 'u') => `${p}${++uid}`

export function avatarHtml(c: D.Creator, size = 24): string {
  if (c.avatar.img) return `<span class="av" style="--s:${size}px"><img src="${c.avatar.img}" alt="" width="${size}" height="${size}" draggable="false"></span>`
  const [a1, a2] = c.avatar.colors!
  return `<span class="av" style="--s:${size}px;--a1:${a1};--a2:${a2}" aria-hidden="true">${c.avatar.initials}</span>`
}

export const coverHtml = (c: { cover: D.CoverSpec; brand: string }): string => coverSvg(getArt(), c.cover.kind, c.cover.colors, c.brand, nextUid('cv'))

export function clipCard(id: string): string {
  const session = store.get().session
  if (session && !session.sample) {
    const item = session.media[id]
    const creator = session.creators[item.creatorId]
    return `<div class="clip"><div class="clip-media">
      <video src="${esc(item.mediaUrl)}" muted loop playsinline preload="none"></video>
      <div class="clip-top"><span class="clip-chip">${iconSvg('film', 12, 2)}Reels</span></div>
      <div class="clip-foot"><div><b>@${esc(creator.handle)}</b><span>${esc(item.caption.slice(0, 140))}</span></div></div>
    </div><span class="stamp yes">${t('yes')}</span><span class="stamp no">${t('no')}</span><span class="stamp super">${t('super')}</span></div>`
  }
  const c = D.contentById[id], cr = D.creatorById[c.creatorId]
  const secs = `0:${String(c.seconds).padStart(2, '0')}`
  return `<div class="clip"><div class="clip-media">
      <img src="${c.img}" alt="" draggable="false">
      <div class="clip-top"><span class="clip-chip">${iconSvg(PLATFORM[c.platform][1], 12, 2)}${PLATFORM[c.platform][0]}</span><span class="clip-chip tnum">${secs}</span></div>
      <p class="clip-hook"><span>${esc(tr(c.hook!))}</span></p>
      <div class="clip-foot">${avatarHtml(cr, 32)}<div><b>@${cr.handle}</b><span>${t('followersN', { n: cr.followers })} · ${t('viewsN', { n: c.views })}</span></div></div>
    </div>
    <span class="stamp yes">${t('yes')}</span><span class="stamp no">${t('no')}</span><span class="stamp super">${t('super')}</span></div>`
}

const shrug = (extra = '') => `<span class="mascot m-shrug${extra}" aria-hidden="true">${mascotSvg(nextUid('mc'))}</span>`

export const styleEmpty = () => `<div class="deck-empty">${shrug(' m-hop')}<b>${t('deckDone')}</b><button type="button" class="btn btn-light" data-act="restart-style">${iconSvg('rotate', 14)}${t('deckRestart')}</button></div>`

export const feedEmpty = () => `<div class="deck-empty">${shrug()}<b>${t('feedDone')}</b><span class="meta">${t('feedDoneSub')}</span><button type="button" class="btn btn-light" data-act="restart-feed">${iconSvg('rotate', 14)}${t('deckRestart')}</button></div>`

export function campaignCard(id: string): string {
  const s = store.get()
  const raw = D.campaignById[id]
  const c = campaignView(s, raw)
  const d = dealOf(s, c)
  const pubTag = c.publisher.kind === 'agency' && c.publisher.agency
    ? `<span class="cpub">${esc(t('pubVia', { agency: c.publisher.agency }))}</span>`
    : `<span class="cpub">${esc(t('pubDirect'))}</span>`
  const isAgency = s.creatorPersona === 'agency'
  const matchLine = isAgency
    ? (() => { const rm = rosterMatch(s, raw); return t('rosterMatchLine', { n: rm.count, p: rm.topMatch }) })()
    : t('yourMatch', { p: myMatch(s, raw) })
  const chip = (icon: 'user' | 'send' | 'calendar' | 'image', text: string) => `<span class="dchip">${iconSvg(icon, 13, 2)}${esc(text)}</span>`
  const chips = [chip(d.own ? 'user' : 'send', d.collab), d.window ? chip('calendar', d.window) : '', chip('image', d.ads)].join('')
  const why = whyYou(s, raw)
  const whyChips = why.keys.map((k) => `<span class="chip">${iconSvg('check', 12, 2.4)}${esc(t(`t_${k}`))}</span>`).join('')
  const terms = termList(s, c, d).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
  return `<article class="ccard tinted" style="--h:${c.hue}" aria-label="${esc(c.brand)}">
    <div class="cflip">
      <div class="cface cfront">
        <div class="ccover">${coverHtml(c)}${c.invited && s.inviteAt > 0 ? `<span class="pill brand">${t('invitedYou')}</span>` : ''}</div>
        <div class="cbody">
          <div class="cbrand"><span class="blogo">${c.brand[0]}</span><span class="cbrand-name">${esc(c.brand)}</span>${pubTag}</div>
          <div class="cnet"><b>${esc(d.net)}</b>${d.held ? `<span class="chold">${esc(d.held)}</span>` : ''}</div>
          <p class="cline">${esc(d.line)}</p>
          <div class="cchips">${chips}</div>
          <div class="cwhy">
            <div class="cwhy-h"><b>${t('whyYou')}</b><span class="cmatch">${iconSvg('target', 14, 2)}${matchLine}</span></div>
            ${why.sentence ? `<p>${esc(why.sentence)}</p>` : ''}
            <div class="cwhy-chips">${whyChips}</div>
          </div>
        </div>
      </div>
      <div class="cface cback" aria-hidden="true">
        <div class="cback-top"><span class="blogo">${c.brand[0]}</span><b>${esc(c.brand)}</b><span class="cback-net">${esc(d.net)}</span></div>
        <dl class="cterms">${terms}</dl>
        <p class="cback-hint">${t('tapFlip')}</p>
      </div>
    </div>
    <span class="stamp yes">${isAgency ? t('applyRoster') : t('interested')}</span><span class="stamp no">${t('pass')}</span>
  </article>`
}

export function flipCard(slot: HTMLElement | null) {
  const card = slot?.querySelector<HTMLElement>('.ccard')
  if (!card) return
  const on = card.classList.toggle('is-flipped')
  card.querySelector('.cfront')?.setAttribute('aria-hidden', String(on))
  card.querySelector('.cback')?.setAttribute('aria-hidden', String(!on))
}

export const ucLine2 = (c: Campaign) => `<span class="uc-num">${num(c.postsTotal)}</span> <span class="rest">${t(`ucRest_${c.id}`)}</span>`
export const ucSub = (c: Campaign) => t(`ucSub_${c.id}`, { n: c.postsTotal, price: eur(c.pricePerPost) })

export function fillReveal(reveal: HTMLElement, id: string) {
  const c = D.campaignById[id]
  reveal.style.setProperty('--h', String(c.hue))
  reveal.querySelector('.mark-tag')!.textContent = `· ${t(`ucTag_${id}`)}`
  reveal.querySelector('h1 .mask:nth-child(2) > span')!.innerHTML = ucLine2(c)
  reveal.querySelector('.sub')!.textContent = ucSub(c)
  reveal.querySelectorAll<HTMLElement>('.tile[data-id]').forEach((el) => el.classList.toggle('is-origin', el.dataset.id === id))
}

export const ago = (at: number) => { const s = Math.max(0, Math.round((Date.now() - at) / 1000)); return s < 2 ? t('justNow') : t('agoS', { n: s }) }

export function changeText(it: FeedItem): string {
  const first = (store.get().session?.creators[it.creatorId] ?? D.creatorById[it.creatorId])?.name.split(' ')[0] ?? ''
  return it.reason === 'music' ? t('crMusic', { name: first, time: '0:06' }) : t('crGeneric', { name: first })
}

export function feedItemHtml(it: FeedItem, isNew: boolean): string {
  const c = store.get().session?.creators[it.creatorId] ?? D.creatorById[it.creatorId]
  if (!c) return ''
  const ok = D.hero.mustHaves.slice(it.reason ? 1 : 0).map((m) => `<span class="ck">${iconSvg('check', 11, 2.8)}${tr(m.check)}</span>`).join('')
  const flag = it.reason === 'music' ? `<span class="ck warn" data-flag="music">${iconSvg('alert', 11, 2.4)}${t('flagMusic')}</span>` : ''
  const done: Record<string, [string, string]> = { approved: ['green', t('approvedSt')], auto: ['green', t('autoApproved')], changes: ['amber', t('changesAsked')] }
  const st = done[it.status]
  const flagged = !!it.reason
  const actions = st ? `<span class="pill ${st[0]}" data-state="${it.status}">${st[1]}</span>`
    : `<button type="button" class="btn btn-light" data-act="approve" data-id="${it.id}">${iconSvg('check', 13, 2.4)}${flagged ? t('okIt') : t('approve')}</button><button type="button" class="btn btn-link" data-act="changes" data-id="${it.id}">${flagged ? t('sendChange') : t('requestChanges')}</button>`
  return `<li class="fi${isNew ? ' is-new' : ''}" data-item="${it.id}">${it.img ? `<img src="${esc(it.img)}" alt="" draggable="false">` : avatarHtml(c, 36)}<div>
    <div class="ft1"><b>@${esc(c.handle)}</b><span>${t('postsN', { n: it.posts })}</span><span>·</span><span data-at="${it.at}">${ago(it.at)}</span></div>
    <div class="checks">${ok}${flag}</div><div class="fa">${actions}</div></div></li>`
}
