import type { CSSProperties } from 'react'
import * as D from '../data.ts'
import { contrast } from '../art/covers.ts'
import { useLang } from '../hooks.ts'
import { t } from '../i18n.ts'

interface Mark { name: string; bg: string; fg: string }
const brands = (): Mark[] => [...D.campaigns, ...D.pastGigs].map((c) => {
  const [bg, a, b] = c.cover.colors
  const fg = [a, b, '#151515'].find((x) => contrast(x, bg) >= 3.5) ?? '#151515'
  return { name: c.brand, bg, fg }
})

const LOOKS: ReadonlyArray<CSSProperties> = [
  { fontFamily: 'Zumzet, Geist, sans-serif', fontWeight: 800, fontSize: 40 },
  { fontFamily: 'Geist, sans-serif', fontWeight: 800, fontSize: 34, textTransform: 'uppercase', letterSpacing: '-0.03em' },
  { fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 400, fontSize: 44 },
  { fontFamily: 'Geist, sans-serif', fontWeight: 500, fontSize: 26, textTransform: 'uppercase', letterSpacing: '0.28em' },
  { fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 32, textTransform: 'uppercase', letterSpacing: '0.06em' },
  { fontFamily: 'Geist, sans-serif', fontWeight: 300, fontSize: 46, letterSpacing: '-0.04em' },
  { fontFamily: 'Zumzet, Geist, sans-serif', fontWeight: 800, fontSize: 32, textTransform: 'uppercase' },
  { fontFamily: 'Geist, sans-serif', fontWeight: 600, fontSize: 34, letterSpacing: '-0.02em' },
]

function Row({ list, back }: { list: Array<Mark & { look: number }>; back?: boolean }) {
  const group = [...list, ...list]
  const items = [...group, ...group]
  return (
    <div className={`river-row${back ? ' is-back' : ''}`}>
      <ul className="river-track" aria-label={t('riverRow')}>
        {items.map((m, i) => (
          <li key={i} className="river-mark" aria-hidden={i >= list.length ? true : undefined} style={{ background: m.bg, color: m.fg, ...LOOKS[m.look] }}>{m.name}</li>
        ))}
      </ul>
    </div>
  )
}

export function River() {
  useLang()
  const all = brands().map((m, i) => ({ ...m, look: i % LOOKS.length }))
  const second = [...all.slice(4), ...all.slice(0, 4)]
  return (
    <section className="river" id="river" aria-labelledby="river-t">
      <h2 className="sec-title" id="river-t">{t('riverTitle')}</h2>
      <div className="river-clip"><div className="river-band">
        <Row list={all} />
        <Row list={second} back />
      </div></div>
    </section>
  )
}
