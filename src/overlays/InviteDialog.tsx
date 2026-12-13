import { Button } from '@ui-sdk/react/button'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/react/dialog'
import { Heads } from '../components/Avatar.tsx'
import { Icon } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { go } from '../router.ts'
import { eur, num, t } from '../i18n.ts'
import { store } from '../store.ts'
import { toast } from '../toast.ts'
import { shortlistStats } from '../derive.ts'

function InviteBody() {
  const s = store.get()
  const { qualified, n: N, needed } = shortlistStats(s), top = qualified.slice(0, 8).map((r) => r.c)
  const where = s.brief.deliverable === 'own-account' ? t('whereOwn') : t('whereBrand')
  return (
    <>
      <div className="modal-top">
        <div className="modal-heads"><Heads list={top} size={24} />{N > top.length && <b className="count">+{num(N - top.length)}</b>}</div>
        <DialogTitle className="card-title">{t('inviteAll', { n: N })}</DialogTitle>
        <DialogDescription>{t('invLead')}</DialogDescription>
      </div>
      <div className="states">
        <div className="state"><span className="ic"><Icon name="eye" size={15} /></span><div><b>{t('invSeesTitle')}</b><span>{t('invSees', { price: eur(s.brief.price), where })}</span></div></div>
        <div className="state"><span className="ic"><Icon name="users" size={15} /></span><div><b>{t('invInTitle')}</b><span>{t('invIn')}</span></div></div>
        <div className="state"><span className="ic"><Icon name="shield" size={15} /></span><div><b>{t('invPaidTitle')}</b><span>{t('invPaid')}</span></div></div>
      </div>
      <p className="modal-note">{t('invMore', { m: needed })}</p>
      <div className="modal-foot">
        <DialogClose className="btn btn-light is-big" data-act="close-overlay">{t('cancel')}</DialogClose>
        <Button className="btn btn-primary" data-act="send-invites" id="send-invites" onClick={() => { store.sendInvites(qualified.map(({ c }) => c.id)); toast(t('invSentToast')); go('#/brand/campaign') }}><Icon name="send" size={15} />{t('invSend')}</Button>
      </div>
    </>
  )
}

export function InviteDialog() {
  useLang()
  const open = useStore((s) => s.overlay?.kind === 'invite')
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) store.setOverlay(null) }}>
      <DialogBackdrop className="modal-back" />
      <DialogContent className="modal" initialFocus="#send-invites">
        <InviteBody />
      </DialogContent>
    </Dialog>
  )
}
