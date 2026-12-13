import * as D from '../data.ts'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/react/dialog'
import { Avatar } from '../components/Avatar.tsx'
import { Icon } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { t } from '../i18n.ts'
import { store } from '../store.ts'
import { shortlistStats, whyTraits } from '../derive.ts'

function DrawerBody({ id }: { id: string }) {
  const state = store.get()
  const { w, all } = shortlistStats(state)
  const result = all.find(row => row.c.id === id)
  if (!result) return null
  const { c, m, clips, reasons } = result
  const media = state.session && !state.session.sample ? state.session.media : null
  const why = whyTraits(c.traits, w, 3)
  return (
    <>
      <div className="modal-top drawer-top">
        <Avatar c={c} size={48} />
        <div>
          <DialogTitle className="card-title">{c.name}</DialogTitle>
          <DialogDescription>@{c.handle}{c.city && ' · ' + c.city}{c.followers >= 0 && ' · ' + t('followersN', { n: c.followers })}</DialogDescription>
        </div>
        <div className="pct"><b>{m}</b><span>{t('slScore')}</span></div>
      </div>
      <div className="drawer-why">{why.map((k) => <span key={k} className="chip"><Icon name="check" size={12} strokeWidth={2.4} />{t(`t_${k}`)}</span>)}</div>
      <div className="drawer-sec">{t('slSupporting')}</div>
      <div className="drawer-clips">{clips.map(cid => media
        ? <video key={cid} src={media[cid].mediaUrl} controls playsInline preload="metadata" aria-label={media[cid].caption} />
        : <img key={cid} src={D.contentById[cid].img} alt="" draggable={false} />)}</div>
      {reasons.length > 0 && <p className="evidence">{reasons.slice(0, 2).join(' · ').replace('Categorii comune: ', '')}</p>}
      <div className="drawer-sec">{t('drBars')}</div>
      <div className="drawer-legend"><span><i className="k-creator" />{t('drCreator')}</span><span><i className="k-brief" />{t('drBrief')}</span></div>
      <div className="drawer-bars">{D.TRAITS.map((k) => (
        <div className="dbar" key={k}>
          <span className="tl">{t(`t_${k}`)}</span>
          <span className="dtrack"><i className="k-creator" style={{ width: `${Math.round(c.traits[k] * 100)}%` }} /><i className="k-brief" style={{ width: `${Math.round(((w[k] + 1) / 2) * 100)}%` }} /></span>
        </div>
      ))}</div>
      <div className="modal-foot"><DialogClose className="btn btn-light is-big" data-act="close-overlay">{t('close')}</DialogClose></div>
    </>
  )
}

export function CreatorDrawer() {
  useLang()
  const o = useStore((s) => s.overlay)
  const id = o?.kind === 'creator' ? o.id : null
  return (
    <Dialog open={id !== null} onOpenChange={(v) => { if (!v) store.setOverlay(null) }}>
      <DialogBackdrop className="modal-back" />
      <DialogContent className="modal drawer">{id ? <DrawerBody id={id} /> : null}</DialogContent>
    </Dialog>
  )
}
