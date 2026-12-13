import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { Button } from '@ui-sdk/react/button'
import * as D from '../data.ts'
import type { TraitKey } from '../data.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Cover } from '../components/Cover.tsx'
import { Logo } from '../components/Logo.tsx'
import { Icon } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { num, t, tr } from '../i18n.ts'
import { store } from '../store.ts'
import { LIMITS, FLOOR_EUR, me, myTraits } from '../derive.ts'
import { toast } from '../toast.ts'

type Step = 'connect' | 'limits' | 'reading' | 'reveal'
const clipName = (id: string) => { const c = D.contentById[id]; return c.hook ? tr(c.hook) : t('obClipUntitled') }
const ClipList = ({ ids }: { ids: string[] }) => <ul className="ob-list">{ids.map((id) => <li key={id}>{clipName(id)}</li>)}</ul>
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const NOUN_TRAITS: TraitKey[] = ['talksToCamera', 'humor', 'polished', 'fastCuts']
const ADJ_TRAITS: TraitKey[] = ['naturalLight', 'handheld', 'textOnScreen', 'productEarly']
export function dnaOf(traits: D.Traits) {
  const top = (list: TraitKey[]) => [...list].sort((a, b) => traits[b] - traits[a] || D.TRAITS.indexOf(a) - D.TRAITS.indexOf(b))[0]
  const noun = top(NOUN_TRAITS), adj = top(ADJ_TRAITS)
  const ranked = [...D.TRAITS].sort((a, b) => traits[b] - traits[a] || D.TRAITS.indexOf(a) - D.TRAITS.indexOf(b))
  const [a, b, c] = ranked.slice(0, 3).map((k) => t(`p_${k}`))
  return { noun, adj, name: t('dnaName', { noun: t(`noun_${noun}`), adj: t(`adj_${adj}`) }), sentence: t('dnaSentence', { a, b, c }) }
}

const STICKER: Record<string, D.CoverSpec> = {
  talksToCamera: { kind: 'vinyl', colors: ['#3b1c78', '#b98cff', '#ffd76a'] },
  humor: { kind: 'festival', colors: ['#ff7a2f', '#ffd166', '#2b1640'] },
  polished: { kind: 'dropper', colors: ['#d4f3ef', '#1f8f86', '#e9c46a'] },
  fastCuts: { kind: 'sneaker', colors: ['#dfe8ff', '#2f5bd3', '#ff5a5f'] },
}

function TikTokMark() {
  return <span className="ob-ic ob-tiktok"><Icon name="tiktok" size={22} strokeWidth={1} /></span>
}

function Connecting() {
  return (
    <div className="ob-loading">
      <div className="ob-link" aria-hidden="true">
        <TikTokMark />
        <span className="ob-signal"><i /><i /><i /></span>
        <span className="ob-ic ob-roi"><Logo size={36} /></span>
      </div>
      <b>{t('obConnecting')}</b>
      <span>@{me.handle}</span>
    </div>
  )
}

function Connect({ onNext }: { onNext: () => void }) {
  const dna = useStore((s) => s.dna)
  const [mode, setMode] = useState<'pick' | 'loading' | 'tiktok' | 'clips'>(dna.source === 'tiktok' ? 'tiktok' : dna.source === 'clips' ? 'clips' : 'pick')
  useEffect(() => {
    if (mode !== 'loading') return
    const id = setTimeout(() => { store.setDna({ source: 'tiktok', clips: [...me.contentIds] }); setMode('tiktok') }, reduced() ? 250 : 1300)
    return () => clearTimeout(id)
  }, [mode])
  const clips = me.contentIds
  const toggle = (id: string) => {
    const has = dna.clips.includes(id)
    if (has && dna.clips.length === 1) return
    store.setDna({ source: 'clips', clips: has ? dna.clips.filter((x) => x !== id) : [...dna.clips, id] })
  }
  return (
    <>
      <div className="ob-head"><h2>{t('obConnectTitle')}</h2><p>{t('obConnectSub')}</p></div>
      <div className="ob-body">
        {mode === 'pick' && (
          <>
            <button type="button" className="ob-row" data-act="ob-tiktok" onClick={() => setMode('loading')}>
              <TikTokMark /><span><b>{t('obTiktok')}</b><span>{t('obTiktokSub')}</span></span>
            </button>
            <button type="button" className="ob-row" data-act="ob-clips" onClick={() => { store.setDna({ source: 'clips', clips: [...clips] }); setMode('clips') }}>
              <span className="ob-ic"><Icon name="film" size={20} /></span><span><b>{t('obClips')}</b><span>{t('obClipsSub')}</span></span>
            </button>
          </>
        )}
        <div className="ob-profile" role="status">
          {mode === 'loading' && <Connecting />}
          {mode === 'tiktok' && (
            <>
              <div className="ob-who"><Avatar c={me} size={52} /><div><b>@{me.handle}</b><span>{t('obProfile', { n: num(me.followers), city: me.city })}</span></div></div>
              <p className="ob-note"><Icon name="check" size={16} strokeWidth={2.4} />{t('obFound', { n: clips.length })}</p>
            </>
          )}
        </div>
        {mode === 'tiktok' && <ClipList ids={clips} />}
        {mode === 'clips' && (
          <div className="ob-profile">
            <div className="ob-picks">{clips.map((id) => (
              <button key={id} type="button" className="ob-pick" aria-pressed={dna.clips.includes(id)} data-act="ob-clip" onClick={() => toggle(id)}>
                <span className="ob-box"><Icon name="check" size={14} strokeWidth={2.6} /></span>{clipName(id)}
              </button>
            ))}</div>
          </div>
        )}
      </div>
      <div className="ob-foot"><Button className="btn btn-ink ob-go" data-act="ob-next" disabled={mode === 'pick' || mode === 'loading'} onClick={onNext}>{t('obContinue')}<Icon name="arrowRight" size={16} /></Button></div>
    </>
  )
}

function Limits({ onNext }: { onNext: () => void }) {
  const limits = useStore((s) => s.dna.limits)
  const toggle = (id: string) => store.setDna({ limits: limits.includes(id) ? limits.filter((x) => x !== id) : [...limits, id] })
  return (
    <>
      <div className="ob-head"><h2>{t('obLimitsTitle')}</h2><p>{t('obLimitsSub')}</p></div>
      <div className="ob-body">
        {LIMITS.map((id) => (
          <button key={id} type="button" className="ob-row is-check" aria-pressed={limits.includes(id)} data-act="ob-limit" data-limit={id} onClick={() => toggle(id)}>
            <span className="ob-box"><Icon name="check" size={14} strokeWidth={2.6} /></span>
            <span><b>{t(`lim_${id}`, { n: FLOOR_EUR })}</b><span>{t(`lim_${id}_sub`)}</span></span>
          </button>
        ))}
      </div>
      <div className="ob-foot"><Button className="btn btn-ink ob-go" data-act="ob-next" onClick={onNext}>{t('obContinue')}<Icon name="arrowRight" size={16} /></Button></div>
    </>
  )
}

function Reading({ onNext }: { onNext: () => void }) {
  useEffect(() => {
    const id = setTimeout(onNext, reduced() ? 600 : 2300)
    return () => clearTimeout(id)
  }, [onNext])
  const clips = useStore((s) => s.dna.clips)
  return (
    <>
      <div className="ob-head"><h2>{t('obReading')}</h2><p>{t('obReadingSub', { n: clips.length })}</p></div>
      <div className="ob-body ob-reading" role="status">
        <ClipList ids={clips} />
        <div className="ob-scan"><i /></div>
        <ul className="ob-steps">{D.TRAITS.slice(0, 4).map((k, i) => <li key={k} style={{ '--i': i } as CSSProperties}><Icon name="check" size={13} strokeWidth={2.4} />{t(`t_${k}`)}</li>)}</ul>
      </div>
    </>
  )
}

function Reveal({ onDone }: { onDone: () => void }) {
  const dna = useStore((s) => s.dna)
  const [editing, setEditing] = useState(false)
  const traits = myTraits(dna)
  const info = dnaOf(traits)
  const sticker = STICKER[info.noun]
  const share = async () => {
    const text = `${info.name}. ${info.sentence} roi`
    try {
      if (typeof navigator.share === 'function') await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); toast(t('obCopied')) }
    } catch {   }
  }
  const nudge = (k: TraitKey, d: number) => store.setDna({ nudge: { ...dna.nudge, [k]: Math.max(-0.5, Math.min(0.5, (dna.nudge[k] ?? 0) + d)) } })
  const toggleClip = (id: string) => {
    const has = dna.clips.includes(id)
    if (has && dna.clips.length <= 1) return
    store.setDna({ clips: has ? dna.clips.filter((x) => x !== id) : [...dna.clips, id] })
  }
  return (
    <>
      <div className="ob-head is-reveal"><h2>{t('obRevealTitle')}</h2></div>
      <div className="ob-body ob-reveal">
        <section className="dna-card" aria-label={info.name}>
          <Cover as="div" className="dna-cover" cover={sticker ?? STICKER.talksToCamera} brand={info.name} />
          <div className="dna-name" data-testid="dna-name">{info.name}</div>
          <p className="dna-sentence">{info.sentence}</p>
          <div className="dna-bars">{D.TRAITS.map((k) => (
            <div className="dna-bar" key={k}><span className="tl">{t(`t_${k}`)}</span><span className="track"><i style={{ transform: `scaleX(${traits[k].toFixed(3)})` }} /></span><span className="tv tnum">{Math.round(traits[k] * 100)}</span></div>
          ))}</div>
        </section>
        {editing && (
          <section className="dna-edit">
            <b>{t('obEditClips')}</b>
            <div className="ob-picks">{me.contentIds.map((id) => {
              const on = dna.clips.includes(id)
              return (
                <div className="ob-pickrow" key={id} data-clip={id} aria-disabled={!on || undefined}>
                  <span>{clipName(id)}</span>
                  <button type="button" className="btn btn-light" data-act="dna-clip" disabled={on && dna.clips.length <= 1} onClick={() => toggleClip(id)}>{t(on ? 'obRemove' : 'obAddBack')}</button>
                </div>
              )
            })}</div>
            <b>{t('obEditTraits')}</b>
            {D.TRAITS.map((k) => (
              <div className="dna-nudge" key={k}>
                <span>{t(`t_${k}`)}</span>
                <button type="button" className="step-btn" aria-label={t('obLess', { trait: t(`t_${k}`) })} data-act="nudge-down" data-trait={k} onClick={() => nudge(k, -0.1)}>-</button>
                <button type="button" className="step-btn" aria-label={t('obMore', { trait: t(`t_${k}`) })} data-act="nudge-up" data-trait={k} onClick={() => nudge(k, 0.1)}>+</button>
              </div>
            ))}
          </section>
        )}
      </div>
      <div className="ob-foot is-reveal">
        <Button className="btn btn-light is-big" data-act="dna-share" onClick={share}><Icon name="send" size={15} />{t('obShare')}</Button>
        <Button className="btn btn-light is-big" data-act="dna-edit" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>{t(editing ? 'obEditDone' : 'obNotMe')}</Button>
        <Button className="btn btn-ink ob-go" data-act="ob-finish" onClick={onDone}>{t('obFinish')}<Icon name="arrowRight" size={16} /></Button>
      </div>
    </>
  )
}

export function Onboard() {
  useLang()
  const [step, setStep] = useState<Step>('connect')
  return (
    <div className="onboard" data-step={step} role="region" aria-label={t('obLabel')}>
      <div className="ob-dots" aria-hidden="true">{(['connect', 'limits', 'reading', 'reveal'] as Step[]).map((s) => <i key={s} className={s === step ? 'is-on' : undefined} />)}</div>
      {step === 'connect' && <Connect onNext={() => setStep('limits')} />}
      {step === 'limits' && <Limits onNext={() => setStep('reading')} />}
      {step === 'reading' && <Reading onNext={() => setStep('reveal')} />}
      {step === 'reveal' && <Reveal onDone={() => store.finishOnboarding()} />}
    </div>
  )
}
