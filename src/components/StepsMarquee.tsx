import { useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../icons.tsx'
import type { IconName } from '../icons.tsx'
import { useLang } from '../hooks.ts'
import { t } from '../i18n.ts'

const STEPS: ReadonlyArray<readonly [string, string, string, string, IconName]> = [
  ['marqWord1', 'marqCopy1', 'marqLink1', '#/brand/brief', 'list'],
  ['marqWord2', 'marqCopy2', 'marqLink2', '#/brand/style', 'sparkles'],
  ['marqWord3', 'marqCopy3', 'marqLink3', '#/brand/shortlist', 'users'],
  ['marqWord4', 'marqCopy4', 'marqLink4', '#/brand/campaign', 'wallet'],
]

const A = 0.05, B = 0.95
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function StepsMarquee() {
  const lang = useLang()
  const sec = useRef<HTMLElement>(null)
  const track = useRef<HTMLOListElement>(null)
  const prog = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLElement>(null)
  const centresRef = useRef<number[]>([])
  const rangeRef = useRef<{ from: number; to: number }>({ from: 0, to: 0 })
  const [active, setActive] = useState(0)
  const [query] = useState(() => matchMedia('(max-width: 760px), (pointer: coarse), (prefers-reduced-motion: reduce)'))
  const [stacked, setStacked] = useState(query.matches)
  useLayoutEffect(() => {
    const sync = () => setStacked(query.matches)
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [query])

  useLayoutEffect(() => {
    const s = sec.current!, tr = track.current!, pr = prog.current!, fl = fill.current!
    if (stacked) return
    const native = CSS.supports('animation-timeline: view()') && new URLSearchParams(location.search).get('sdt') !== '0'
    if (!native) tr.style.animation = 'none'
    let centres: number[] = [], from = 0, to = 0, shown = -1
    const measure = () => {
      const w = [...tr.children].map((li) => li as HTMLElement)
      centres = w.map((li) => li.offsetLeft + li.offsetWidth / 2)
      const hostW = tr.parentElement?.clientWidth ?? s.clientWidth
      from = hostW / 2 - centres[0]
      to = hostW / 2 - centres[centres.length - 1]
      centresRef.current = centres
      rangeRef.current = { from, to }
      tr.style.setProperty('--from', `${from}px`)
      tr.style.setProperty('--to', `${to}px`)
      frame()
    }
    const frame = () => {
      if (!centres.length) return
      const r = s.getBoundingClientRect()
      const q = clamp((clamp(-r.top / Math.max(1, s.offsetHeight - innerHeight)) - A) / (B - A))
      const x = from + (to - from) * q
      if (!native) tr.style.translate = `${x}px 0`
      pr.style.setProperty('--q', q.toFixed(4))
      fl.style.transform = `scaleX(${q.toFixed(4)})`
      const mid = (tr.parentElement?.clientWidth ?? s.clientWidth) / 2
      let best = 0
      centres.forEach((c, i) => { if (Math.abs(c + x - mid) < Math.abs(centres[best] + x - mid)) best = i })
      if (best !== shown) { shown = best; setActive(best) }
    }
    const ro = new ResizeObserver(measure)
    ro.observe(tr); ro.observe(s)
    addEventListener('scroll', frame, { passive: true })
    addEventListener('resize', measure)
    let mounted = true
    void document.fonts.ready.then(() => { if (mounted) measure() })
    measure()
    return () => {
      mounted = false
      ro.disconnect()
      removeEventListener('scroll', frame)
      removeEventListener('resize', measure)
      tr.style.translate = ''
      tr.style.animation = ''
      pr.style.removeProperty('--q')
      fl.style.transform = ''
      tr.style.removeProperty('--from')
      tr.style.removeProperty('--to')
    }
  }, [lang, stacked])

  const jumpTo = (index: number) => {
    const s = sec.current
    if (!s) return
    const centres = centresRef.current
    const { from, to } = rangeRef.current
    const span = s.offsetHeight - innerHeight
    if (!centres.length || span <= 0 || Math.abs(to - from) < 1) { setActive(index); return }
    const mid = (track.current?.parentElement?.clientWidth ?? s.clientWidth) / 2
    const targetX = mid - centres[index]
    const q = clamp((targetX - from) / (to - from))
    const raw = A + q * (B - A)
    const sectionTop = s.getBoundingClientRect().top + scrollY
    scrollTo({ top: sectionTop + raw * span, behavior: 'smooth' })
  }

  return (
    <section className={stacked ? "marq is-stacked" : "marq"} ref={sec} aria-label={t('marqLabel')} data-active={active} data-step={active + 1}>
      <div className="marq-stage">
        <div className="marq-ribbon">
          <ol className="marq-track" ref={track}>
            {STEPS.map(([word, c, l, h], i) => (
              <li key={word} className={i === active ? 'is-on' : undefined} data-step={i + 1}>
                {stacked ? <h2 className="mw-btn">
                  <span className="mw-num" aria-hidden="true">0{i + 1}</span>
                  <span className="mw">{t(word)}</span>
                </h2> : <button type="button" className="mw-btn" onClick={() => jumpTo(i)} aria-current={i === active ? 'step' : undefined}>
                  <span className="mw-num" aria-hidden="true">0{i + 1}</span>
                  <span className="mw">{t(word)}</span>
                </button>}
                <div className="marq-static"><p>{t(c)}</p><a className="btn btn-light" href={h}>{t(l)} <Icon name="arrowRight" size={14} /></a></div>
              </li>
            ))}
          </ol>
        </div>
        <div className="marq-card" data-step={active + 1}>
          <div className="marq-card-in">
            <div className="marq-card-top">
              <span className="marq-n">
                <span className="marq-ic"><Icon name={STEPS[active][4]} size={13} strokeWidth={2.2} /></span>
                {t('marqOf', { n: active + 1 })}
              </span>
              <div className="marq-dots" role="tablist" aria-label={t('marqLabel')}>
                {STEPS.map(([word], i) => (
                  <button
                    key={word}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    aria-label={t('marqOf', { n: i + 1 })}
                    className={`marq-dot${i === active ? ' is-on' : i < active ? ' is-past' : ''}`}
                    onClick={() => jumpTo(i)}
                  />
                ))}
              </div>
            </div>
            <div className="marq-prog" ref={prog} aria-hidden="true">
              <span className="marq-prog-colors" />
              <i ref={fill} />
            </div>
            <div className="marq-slides">
              {STEPS.map(([word, c, l, h], i) => (
                <div key={word} className={`marq-slide${i === active ? ' is-on' : i < active ? ' is-before' : ' is-after'}`} data-step={i + 1} inert={i !== active}>
                  <p>{t(c)}</p>
                  <a className="btn btn-step" href={h}>{t(l)} <Icon name="arrowRight" size={14} strokeWidth={2.2} /></a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
