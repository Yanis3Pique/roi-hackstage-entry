import { useEffect, useState } from 'react'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input'
import { Radio, RadioGroup } from '@ui-sdk/react/radio'
import { Switch } from '@ui-sdk/react/switch'
import { Textarea } from '@ui-sdk/react/textarea'
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'
import * as D from '../data.ts'
import type { Deliverable, Platform } from '../data.ts'
import { Cover } from '../components/Cover.tsx'
import { Flow } from '../components/Flow.tsx'
import { Icon, PLATFORM } from '../icons.tsx'
import type { IconName } from '../icons.tsx'
import { useLang, useStore } from '../hooks.ts'
import { date, deOf, eur, locale, num, t, tr } from '../i18n.ts'
import { store } from '../store.ts'
import { shortlistStats } from '../derive.ts'
import { summaryText } from './summary.ts'

const clamp = (v: number | null, lo: number, hi: number) => Math.min(hi, Math.max(lo, v ?? 0))

function Choice({ val, icon, title, desc }: { val: Deliverable; icon: IconName; title: string; desc: string }) {
  return (
    <Radio value={val} className="choice" data-act="deliverable" data-val={val}>
      <span className="radio" /><span className="ic"><Icon name={icon} size={16} /></span><span><b>{t(title)}</b><span>{t(desc)}</span></span>
    </Radio>
  )
}

function BriefStyle() {
  const swipes = useStore((s) => s.swipes)
  const inBrief = useStore((s) => s.styleInBrief)
  if (!inBrief || !swipes.length) {
    return (
      <div className="style-empty">
        <div className="fan">{['ioana-1', 'maria-1', 'bianca-1'].map((id, i) => (
          <div key={id} className="tile" style={{ '--x': `${i * 30}px`, '--y': `${[10, 0, 14][i]}px`, '--rot': `${[-8, 0, 8][i]}deg` } as React.CSSProperties}><img src={D.contentById[id].img} alt="" draggable={false} /></div>
        ))}</div>
        <div><b>{t('styleEmptyTitle')}</b><p>{t('styleEmptyBody')}</p><a className="btn btn-light" href="#/brand/style">{t('styleEmptyCta')} <Icon name="arrowRight" size={14} /></a></div>
      </div>
    )
  }
  const { w, all } = shortlistStats(store.get())
  const { pos } = D.summaryTraits(w)
  return (
    <>
      <p className="learned">{summaryText(w)}</p>
      <div className="learned-foot">{pos.map((k) => <span key={k} className="chip"><Icon name="check" size={12} strokeWidth={2.4} />{t(`t_${k}`)}</span>)}
        <span className="meta">{t('styleLearned', { n: swipes.length })} · {t('mlRanked', { n: all.length })}</span>
        <a className="btn btn-link" href="#/brand/style" style={{ fontSize: 14, marginLeft: 'auto' }}>{t('styleRedo')}</a></div>
    </>
  )
}

export function Brief() {
  const lang = useLang()
  const b = useStore((s) => s.brief)
  const persona = useStore((s) => s.brandPersona)
  const ready = useStore((s) => s.swipes.length > 0 && s.styleInBrief)
  const h = D.hero, campaign = D.campaignById[h.id]
  const narrow = matchMedia('(max-width: 600px)').matches
  const [animate, setAnimate] = useState(false)
  useEffect(() => setAnimate(true), [])
  const dateOpts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
  const isAgency = persona === 'agency'
  const totalPosts = b.posts * b.perCreator
  const fees = totalPosts * b.price
  const rules = b.rules ?? h.mustHaves.map(tr)
  const setRule = (i: number, v: string) => store.setRules(rules.map((r, j) => (j === i ? v : r)))
  const terms: ReadonlyArray<readonly [string, boolean]> = [
    ['termTimeline', true],
    ['termDeliv', b.posts > 0 && b.platforms.length > 0],
    ['termRules', rules.some((r) => r.trim())],
    ['termCollab', true],
    ['termPay', b.price > 0 && b.posts > 0],
    ['termContract', true],
    ['termUsage', true],
  ]

  return (
    <div className="page">
      <div className="brief-head">
        <Cover className="cover" cover={campaign.cover} brand={campaign.brand} />
        <div className="brief-head-meta">
          <p className="eyebrow">
            {isAgency ? t('agencyManaging', { agency: D.AGENCY_DEMAND_NAME, brand: h.brand }) : `${t('briefEyebrow')} · ${h.brand}`}
          </p>
          <h1 className="h1">{b.title || tr(h.name)}</h1>
          <p className="lede" style={{ marginTop: 2 }}>{t('briefDates', { start: date(h.start, dateOpts), end: date(b.deadline, dateOpts) })}</p>
        </div>
        <div className="persona-switch brief-persona" role="group" aria-label={t('viewAs')}>
          <button type="button" className="persona-pill" aria-pressed={!isAgency} data-act="brand-persona" data-persona="brand" onClick={() => store.setBrandPersona('brand')}>
            <Icon name="store" size={13} strokeWidth={2} />{t('personaDirect')}
          </button>
          <button type="button" className="persona-pill" aria-pressed={isAgency} data-act="brand-persona" data-persona="agency" onClick={() => store.setBrandPersona('agency')}>
            <Icon name="building" size={13} strokeWidth={2} />{t('personaAgency')}
          </button>
        </div>
      </div>

      <div className="example-banner" data-testid="example-banner"><Icon name="sparkles" size={15} strokeWidth={2} /><span>{t('briefExample')}</span></div>

      {isAgency && (
        <div className="agency-banner">
          <span className="agency-banner-ic"><Icon name="building" size={16} strokeWidth={2} /></span>
          <span>{t('agencyBriefNote', { agency: D.AGENCY_DEMAND_NAME, brand: h.brand })}</span>
        </div>
      )}

      <section className="card form-card"><h2 className="card-title">{t('secPromote')}</h2>
        <div className="stack" key={lang}>
          <div className="grid2">
            <Field className="field"><FieldLabel className="lab">{t('fName')}</FieldLabel><Input className="input" maxLength={120} defaultValue={b.title || tr(h.name)} onChange={(e) => store.setBriefField('title', e.target.value)} /></Field>
            <Field className="field"><FieldLabel className="lab">{t('fProduct')}</FieldLabel><Input className="input" maxLength={180} defaultValue={b.product || tr(campaign.product)} onChange={(e) => store.setBriefField('product', e.target.value)} /></Field>
          </div>
          <Field className="field"><FieldLabel className="lab">{t('fWhat')}</FieldLabel><Textarea className="textarea" rows={2} maxLength={1500} defaultValue={b.description || t('whatText')} onChange={(e) => store.setBriefField('description', e.target.value)} autoResize={narrow} /></Field>
        </div>
      </section>

      <section className="card form-card"><h2 className="card-title">{t('secVolume')}</h2>
        <div className="grid3">
          <Field className="field"><FieldLabel className="lab">{t('fPosts')}</FieldLabel>
            <span className="suffix">
              <NumberInput value={b.posts} locale={locale()} format={{ maximumFractionDigits: 0 }} min={1} max={500000} onValueChange={(v) => store.setPosts(clamp(v, 1, 500000))}>
                <NumberInputGroup><NumberInputControl className="input" id="f-posts" inputMode="numeric" aria-describedby="f-total" /></NumberInputGroup>
              </NumberInput><span>{t('unitSlots')}</span>
            </span>
          </Field>
          <Field className="field"><FieldLabel className="lab">{t('fPrice')}</FieldLabel>
            <span className="suffix">
              <NumberInput value={b.price} locale={locale()} format={{ maximumFractionDigits: 0 }} min={1} max={500} onValueChange={(v) => store.setPrice(clamp(v, 1, 500))}>
                <NumberInputGroup><NumberInputControl className="input" id="f-price" inputMode="numeric" /></NumberInputGroup>
              </NumberInput><span>€</span>
            </span>
          </Field>
          <div className="total" id="f-total"><div className="lab">{t('fTotal')}</div><div className="v"><Flow id="f-budget" fmt="eur" value={D.brandTotal(fees)} animated={animate} /></div></div>
        </div>
        <p className="note"><span className="tnum" id="f-formula">{`${num(totalPosts)} × ${eur(b.price)} + ${eur(D.bookingFee(fees))} ${t('feeLabel')}`}</span>. {t('totalNote')}</p>
        <div className="grid3 per-creator">
          <Field className="field"><FieldLabel className="lab">{t('fPerCreator')}</FieldLabel>
            <span className="suffix">
              <NumberInput value={b.perCreator} locale={locale()} format={{ maximumFractionDigits: 0 }} min={1} max={50} onValueChange={(v) => store.setPerCreator(clamp(v, 1, 50))}>
                <NumberInputGroup><NumberInputControl className="input" id="f-per" inputMode="numeric" /></NumberInputGroup>
              </NumberInput><span>{t('unitPosts')}</span>
            </span>
          </Field>
          <Field className="field"><FieldLabel className="lab">{t('fDeadline')}</FieldLabel>
            <Input className="input" type="date" id="f-deadline" min={h.start} max="2099-12-31" value={b.deadline}
              onChange={(e) => { if (e.target.validity.valid && e.target.value) store.setBriefField('deadline', e.target.value) }} />
          </Field>
          <p className="creators-line tnum" id="f-creators" data-testid="creators-line">{t('creatorsLine', { n: totalPosts, m: b.posts, de2: deOf(b.posts) })}</p>
        </div>
      </section>

      <section className="card form-card"><h2 className="card-title">{t('secWhere')}</h2>
        <RadioGroup className="choices" aria-label={t('secWhere')} value={b.deliverable} onValueChange={(v) => { if (v) store.setDeliverable(v as Deliverable) }}>
          <Choice val="own-account" icon="user" title="ownTitle" desc="ownDesc" />
          <Choice val="brand-page" icon="send" title="brandTitle" desc="brandDesc" />
        </RadioGroup>
        <div className="switch-row"><div><b>{t('rightsLabel')}</b><span>{t('rightsHint')}</span></div>
          <Switch className="switch" data-act="rights" checked={b.usageRights} onCheckedChange={(v) => store.setRights(v)} aria-label={t('rightsLabel')} /></div>
      </section>

      <section className="card form-card"><h2 className="card-title">{t('secWho')}</h2>
        <div className="rows">
          <div className="row-kv"><span className="k">{t('fPlatforms')}</span>
            <ToggleGroup multiple className="v" aria-label={t('fPlatforms')} value={b.platforms} onValueChange={(v) => { if (v.length) store.setPlatforms(v as Platform[]) }}>
              {(Object.keys(PLATFORM) as Platform[]).map((p) => <Toggle key={p} value={p} className="tag" data-act="platform" data-val={p}><Icon name={PLATFORM[p][1]} size={14} />{PLATFORM[p][0]}</Toggle>)}
            </ToggleGroup></div>
          <div className="row-kv"><span className="k">{t('fFollowers')}</span><span className="v">{t('followersRange', { min: num(h.followers[0]), max: num(h.followers[1]) })}</span></div>
          <div className="row-kv"><span className="k">{t('fCountry')}</span><span className="v">{tr(h.country)}</span></div>
          <div className="row-kv"><span className="k">{t('fAge')}</span><span className="v">{h.minAge}+</span></div>
        </div>
        <div className="switch-row"><div><b>{t('allowAgenciesLabel')}</b><span>{t('allowAgenciesHint')}</span></div>
          <Switch className="switch" data-act="allow-agencies" checked={b.allowAgencies} onCheckedChange={(v) => store.setAllowAgencies(v)} aria-label={t('allowAgenciesLabel')} /></div>
      </section>

      <section className="card form-card"><div className="card-head" style={{ marginBottom: 16 }}><h2 className="card-title">{t('secMust')}</h2><span className="meta">{t('mustHint')}</span></div>
        <ul className="must rules-edit" key={lang}>{rules.map((r, i) => (
          <li key={i}><span className="ok-dot" aria-hidden="true"><Icon name="check" size={13} strokeWidth={2.4} /></span>
            <Textarea className="input" rows={1} autoResize value={r} aria-label={t('ruleN', { n: i + 1 })} data-act="rule" onChange={(e) => setRule(i, e.target.value)} />
            <button type="button" className="btn btn-light icon-btn" aria-label={t('ruleRemove')} data-act="rule-remove" onClick={() => store.setRules(rules.filter((_, j) => j !== i))}><Icon name="x" size={13} strokeWidth={2.2} /></button></li>
        ))}</ul>
        <button type="button" className="btn btn-light is-big rule-add" data-act="rule-add" onClick={() => store.setRules([...rules, ''])}>{t('ruleAdd')}</button>
      </section>

      <section className="card form-card" data-testid="terms-card"><div className="card-head" style={{ marginBottom: 12 }}><h2 className="card-title">{t('secTerms')}</h2><span className="meta tnum" data-testid="terms-count">{t('termsDone', { a: terms.filter(([, ok]) => ok).length, b: terms.length })}</span></div>
        <ul className="terms-check">{terms.map(([k, ok]) => (
          <li key={k} className={ok ? 'is-ok' : undefined} data-term={k} data-ok={ok}>
            <span className="ok-dot" aria-hidden="true">{ok ? <Icon name="check" size={13} strokeWidth={2.4} /> : null}</span>
            <span><b>{t(k)}</b>{k === 'termContract' ? <span>{t('briefContractFixed')}</span> : null}</span>
          </li>
        ))}</ul>
      </section>

      <section className="card form-card" id="style-card"><h2 className="card-title">{t('secStyle')}</h2><BriefStyle /></section>

      <div className="brief-safety"><span className="brief-safety-ic" aria-hidden="true"><Icon name="shield" size={15} strokeWidth={2} /></span><span>{t('briefSafetyNote')}</span></div>

      <div className="form-foot"><span className="meta">{t('savedNote')}</span>{ready
        ? <a className="btn btn-primary" href="#/brand/shortlist">{t('continueShortlist')} <Icon name="arrowRight" size={16} /></a>
        : <a className="btn btn-primary" href="#/brand/style">{t('continueStyle')} <Icon name="arrowRight" size={16} /></a>}</div>
    </div>
  )
}
