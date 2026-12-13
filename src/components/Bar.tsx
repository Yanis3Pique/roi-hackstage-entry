import { Fragment } from 'react'
import { Button } from '@ui-sdk/react/button'
import { BarMenu } from './BarMenu.tsx'
import { Logo } from './Logo.tsx'
import { Icon } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { ROUTES, STEPS, useRoute } from '../router.ts'
import { setLang, t } from '../i18n.ts'

export function Steps() {
  const route = useRoute()
  const picks = useStore((s) => s.swipes.length)
  const invited = useStore((s) => s.invited)
  const done = [picks > 0, picks >= 6, invited > 0, false]
  return (
    <span className="steps">
      {STEPS.map(([r, k], i) => {
        const here = route === r
        const ok = done[i] && !here
        return (
          <Fragment key={r}>
            {i > 0 && <span className="step-sep" aria-hidden="true" />}
            <a className={`tab step${ok ? ' is-done' : ''}`} href={`#/${r}`} aria-label={t(k)} aria-current={here ? 'page' : undefined}>
              <i>{ok ? <Icon name="check" size={11} strokeWidth={2.4} /> : i + 1}</i><span className="lbl">{t(k)}</span>
            </a>
          </Fragment>
        )
      })}
    </span>
  )
}

export function Bar() {
  const route = useRoute()
  const lang = useLang()
  const lastBrand = useStore((s) => s.lastBrand)
  const kind = ROUTES[route].kind
  return (
    <>
      <header className="bar">
        <div className="bar-left"><a className="wordmark" href="#/" aria-label="roi"><Logo />roi</a></div>
        <nav className="bar-mid" aria-label={t('stepBrief')}>{kind === 'brand' && <Steps />}</nav>
        <div className="bar-right">
          <span className="seg" role="group" aria-label={t('viewAs')}>
            <a className="tab" href={`#/${lastBrand}`} aria-current={kind === 'brand' ? 'page' : undefined}>{t('brand')}</a>
            <a className="tab" href="#/creator" aria-current={kind === 'creator' ? 'page' : undefined}>{t('creator')}</a>
          </span>
          <span className="seg seg-lang" role="group" aria-label={t('language')}>
            {(['ro', 'en'] as const).map((l) => (
              <Button key={l} className="tab" data-act="lang" data-lang={l} aria-pressed={lang === l} onClick={() => { setLang(l) }}>{l.toUpperCase()}</Button>
            ))}
          </span>
          <BarMenu />
        </div>
      </header>
      {kind === 'brand' && <nav className="brand-steps"><Steps /></nav>}
    </>
  )
}
