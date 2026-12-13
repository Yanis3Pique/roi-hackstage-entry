import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import * as D from '../data.ts'
import { Avatar } from './Avatar.tsx'
import { Flow } from './Flow.tsx'
import { useLang } from '../hooks.ts'
import { t } from '../i18n.ts'

const PUCK: readonly [number, number] = [320, 175]
const SLOTS: ReadonlyArray<readonly [number, number]> = [[0, -120], [-120, -60], [120, -60], [-240, 0], [240, 0], [-120, 60], [120, 60], [0, 120]]
const DROP_MS = 140, LAND_MS = 420
const diamond = (cx: number, cy: number) => `M${cx - 54} ${cy}L${cx} ${cy - 27}L${cx + 54} ${cy}L${cx} ${cy + 27}Z`
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Hub() {
  useLang()
  const uid = useId().replace(/[^\w-]/g, '')
  const board = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [rolled, setRolled] = useState(false)
  const matched = D.creators.length
  const crew = D.creators.slice(0, SLOTS.length)

  useEffect(() => {
    if (reduced()) { setSeen(true); setRolled(true); return }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect() } }, { threshold: 0.4 })
    io.observe(board.current!)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!seen || rolled) return
    const id = setTimeout(() => setRolled(true), (SLOTS.length - 1) * DROP_MS + LAND_MS)
    return () => clearTimeout(id)
  }, [seen, rolled])

  return (
    <section className="hub" id="hub" aria-labelledby="hub-t">
      <h2 className="sec-title" id="hub-t">{t('hubTitle')}</h2>
      <div className="hub-stage">
        <div className={`hub-board${seen ? ' is-in' : ''}`} ref={board}>
          <svg viewBox="0 0 640 350" role="img" aria-label={t('hubLabel')}>
            <defs>
              <pattern id={`iso${uid}`} width="120" height="60" patternUnits="userSpaceOnUse" patternTransform="translate(20 25)"><path d="M0 30L60 0L120 30L60 60Z" fill="none" stroke="rgba(21,21,21,.1)" strokeWidth="1" /></pattern>
              <radialGradient id={`fade${uid}`} cx="50%" cy="50%" r="50%"><stop offset="50%" stopColor="#fff" /><stop offset="100%" stopColor="#000" /></radialGradient>
              <mask id={`m${uid}`}><rect width="640" height="350" fill={`url(#fade${uid})`} /></mask>
              <linearGradient id={`ring${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: 'var(--brand-1, #d9480f)' }} />
                <stop offset=".36" style={{ stopColor: 'var(--brand-2, #f97316)' }} />
                <stop offset=".62" style={{ stopColor: 'var(--brand-3, #f59e0b)' }} />
                <stop offset="1" style={{ stopColor: 'var(--brand-4, #facc15)' }} />
              </linearGradient>
              <linearGradient id={`tint${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: 'var(--brand-1, #d9480f)', stopOpacity: 0.14 }} />
                <stop offset="1" style={{ stopColor: 'var(--brand-4, #facc15)', stopOpacity: 0.14 }} />
              </linearGradient>
            </defs>
            <rect width="640" height="350" fill={`url(#iso${uid})`} mask={`url(#m${uid})`} />
            {SLOTS.map(([dx, dy], k) => (
              <g className="hub-slot" key={k} style={{ '--k': k } as CSSProperties}>
                <path className="hub-fill" d={diamond(PUCK[0] + dx, PUCK[1] + dy)} fill={`url(#tint${uid})`} />
                <path className="hub-dash" d={diamond(PUCK[0] + dx, PUCK[1] + dy)} fill="none" stroke="rgba(21,21,21,.3)" strokeWidth="1.5" strokeDasharray="5 4" />
              </g>
            ))}
            <g className="hub-puck">
              <ellipse className="puck-shadow" cx="320" cy="213" rx="66" ry="30" />
              <ellipse cx="320" cy="197" rx="58" ry="31" fill="#dcdce4" />
              <rect x="262" y="179" width="116" height="18" fill="#dcdce4" />
              <ellipse cx="320" cy="179" rx="58" ry="31" fill="#e9e9ef" />
              <ellipse className="puck-top" cx="320" cy="175" rx="56" ry="30" fill={`url(#ring${uid})`} />
              <ellipse cx="320" cy="175" rx="50" ry="26" fill="#fff" />
              <text x="320" y="175" textAnchor="middle" dominantBaseline="central" dy="1.5" fontFamily="Geist, sans-serif" fontWeight="700" fontSize="15" letterSpacing="0.14em" fill="#151515" style={{ textTransform: 'uppercase' }}>{t('hubBrief')}</text>
            </g>
          </svg>
          {crew.map((c, k) => (
            <span className="hub-av" key={c.id} data-slot={k} style={{ left: `${((PUCK[0] + SLOTS[k][0]) / 640) * 100}%`, top: `${((PUCK[1] + SLOTS[k][1]) / 350) * 100}%`, '--k': k } as CSSProperties}>
              <Avatar c={c} size={40} />
            </span>
          ))}
        </div>
        <div className="hub-labels">
          <p className="hub-lab is-posts"><b><Flow value={D.hero.postsTotal} fmt="num" animated={false} data-hub="posts" /></b><span>{t('hubPostsLbl', { n: D.hero.postsTotal }).trim()}</span></p>
          <p className="hub-lab is-price"><b><Flow value={D.hero.pricePerPost} fmt="eur" animated={false} data-hub="price" /></b><span>{t('hubPriceLbl')}</span></p>
          <p className="hub-lab is-match"><b><Flow value={rolled ? matched : 0} fmt="num" animated={!reduced()} data-hub="matched" /></b><span>{t('hubMatchLbl', { n: matched }).trim()}</span></p>
        </div>
      </div>
    </section>
  )
}
