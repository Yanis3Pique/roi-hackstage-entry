import { useEffect, useRef, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Icon } from '../icons.tsx'
import { useLang } from '../hooks.ts'
import { t } from '../i18n.ts'
import { createDeck } from '../motion/deck.ts'
import type { Deck, Dir } from '../motion/deck.ts'
import { clipCard } from '../motion/cards.ts'

const CLIP = 'ioana-2'
const done = () => `<div class="deck-empty reward-done"><b>${t('rewardDone')}</b><a class="btn btn-ink" href="#/brand/brief">${t('rewardLink')}</a></div>`

export function FooterReward() {
  const lang = useLang()
  const host = useRef<HTMLDivElement>(null)
  const deck = useRef<Deck | null>(null)
  const [swiped, setSwiped] = useState(false)
  useEffect(() => {
    setSwiped(false)
    const d = createDeck({ host: host.current!, ids: [CLIP], render: clipCard, empty: done, onCommit: () => setSwiped(true) })
    deck.current = d
    return () => { d.stop(); deck.current = null }
  }, [lang])
  const swipe = (dir: Dir) => () => deck.current?.swipe(dir)
  return (
    <section className="reward" id="reward" aria-labelledby="reward-t">
      <h2 className="sec-title" id="reward-t">{t('rewardTitle')}</h2>
      <div className="reward-col">
        <div className="deck reward-deck" id="reward-deck" ref={host} aria-label={t('rewardCard')} />
        <div className="deck-actions">
          <Button className="btn btn-light is-big" data-act="reward-swipe" data-dir="left" disabled={swiped} onClick={swipe('left')}><Icon name="x" size={16} strokeWidth={2.2} />{t('no')}</Button>
          <Button className="btn btn-light is-big" data-act="reward-swipe" data-dir="right" disabled={swiped} onClick={swipe('right')}><Icon name="heart" size={16} strokeWidth={2} />{t('yes')}</Button>
        </div>
      </div>
    </section>
  )
}
