import * as D from '../data.ts'
import { Avatar } from './Avatar.tsx'
import { Icon } from '../icons.tsx'
import { useLang } from '../hooks.ts'
import { eur, num, t } from '../i18n.ts'
import { go } from '../router.ts'
import { store } from '../store.ts'

interface PersonaCard {
  id: 'brand' | 'agency' | 'micro' | 'talent'
  num: string
  tag: string
  title: string
  desc: string
  cta: string
  proof: string
  avatars?: readonly D.Creator[]
  onOpen: () => void
}

export function Ecosystem() {
  useLang()
  const cards: PersonaCard[] = [
    {
      id: 'brand',
      num: '01',
      tag: 'ecoBrandTag',
      title: 'ecoBrandTitle',
      desc: 'ecoBrandDesc',
      cta: 'ecoBrandCta',
      proof: t('ecoBrandProof', { brand: D.hero.brand, posts: num(D.hero.postsTotal), price: eur(D.hero.pricePerPost) }),
      onOpen: () => { store.setBrandPersona('brand'); go('#/brand/brief') },
    },
    {
      id: 'agency',
      num: '02',
      tag: 'ecoAgencyTag',
      title: 'ecoAgencyTitle',
      desc: 'ecoAgencyDesc',
      cta: 'ecoAgencyCta',
      proof: t('ecoAgencyProof'),
      onOpen: () => { store.setBrandPersona('agency'); go('#/brand/brief') },
    },
    {
      id: 'micro',
      num: '03',
      tag: 'ecoMicroTag',
      title: 'ecoMicroTitle',
      desc: 'ecoMicroDesc',
      cta: 'ecoMicroCta',
      proof: t('ecoMicroProof'),
      avatars: D.creators.slice(0, 3),
      onOpen: () => { store.setCreatorPersona('micro'); go('#/creator') },
    },
    {
      id: 'talent',
      num: '04',
      tag: 'ecoTalentTag',
      title: 'ecoTalentTitle',
      desc: 'ecoTalentDesc',
      cta: 'ecoTalentCta',
      proof: t('ecoTalentProof'),
      avatars: D.creators.slice(3, 6),
      onOpen: () => { store.setCreatorPersona('agency'); go('#/creator') },
    },
  ]

  return (
    <section className="eco" id="ecosystem" aria-labelledby="eco-t">
      <div className="eco-head">
        <h2 className="sec-title" id="eco-t">{t('ecoTitle')}</h2>
        <p className="eco-sub">{t('ecoSub')}</p>
      </div>
      <div className="eco-grid">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            className="eco-card"
            data-eco={c.id}
            onClick={c.onOpen}
          >
            <div className="eco-top">
              <span className="eco-num" aria-hidden="true">{c.num}</span>
              <span className="eco-tag">{t(c.tag)}</span>
            </div>
            <h3>{t(c.title)}</h3>
            <p>{t(c.desc)}</p>
            <div className="eco-proof">
              {c.avatars ? (
                <span className="heads eco-heads" aria-hidden="true">
                  {c.avatars.map((cr) => <Avatar key={cr.id} c={cr} size={22} />)}
                </span>
              ) : (
                <span className="eco-dot" aria-hidden="true" />
              )}
              <span>{c.proof}</span>
            </div>
            <div className="eco-foot">
              <span className="eco-cta">{t(c.cta)}</span>
              <span className="eco-go" aria-hidden="true"><Icon name="arrowRight" size={14} strokeWidth={2.2} /></span>
            </div>
          </button>
        ))}
      </div>
      <div className="safety-strip" id="safety" role="region" aria-labelledby="safety-t">
        <div className="safety-head">
          <span className="safety-ic" aria-hidden="true"><Icon name="shield" size={17} strokeWidth={2} /></span>
          <div>
            <h3 id="safety-t">{t('safetyTitle')}</h3>
            <p>{t('safetySub')}</p>
          </div>
        </div>
        <div className="safety-cols">
          <div className="safety-item">
            <span className="safety-k">{t('safetyBriefTag')}</span>
            <b>{t('safetyBriefTitle')}</b>
            <p>{t('safetyBriefDesc')}</p>
          </div>
          <div className="safety-item">
            <span className="safety-k">{t('safetyCreatorTag')}</span>
            <b>{t('safetyCreatorTitle')}</b>
            <p>{t('safetyCreatorDesc')}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
