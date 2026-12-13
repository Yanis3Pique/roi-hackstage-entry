import type { Tr } from './i18n.ts'

export type Platform = 'tiktok' | 'reels' | 'shorts'
export type TraitKey = 'talksToCamera' | 'naturalLight' | 'handheld' | 'humor' | 'productEarly' | 'fastCuts' | 'polished' | 'textOnScreen'
export type Traits = Record<TraitKey, number>
export type CoverKind = 'can' | 'vinyl' | 'festival' | 'dropper' | 'bag' | 'sneaker'
export type CoverSpec = { kind: CoverKind; colors: [string, string, string] }
export type Verdict = 'pass' | 'like' | 'super'
export type Swipe = { id: string; verdict: Verdict }
export type Deliverable = 'own-account' | 'brand-page'
export type CreatorTier = 'micro' | 'medium'
export type BrandPersona = 'brand' | 'agency'
export type CreatorPersona = 'micro' | 'medium' | 'agency'

export interface Clip { id: string; creatorId: string; img: string; pic: number; platform: Platform; seconds: number; views: number; traits: Traits; hook?: Tr }
export interface Creator {
  id: string; name: string; handle: string; city: string; followers: number; platforms: Platform[]; avgViews: number; contentIds: string[]
  tier: CreatorTier; agency?: string; indexedClips: number
  avatar: { img: string; initials?: undefined; colors?: undefined } | { img?: undefined; initials: string; colors: [string, string] }
  traits: Traits
}
export interface Campaign {
  id: string; brand: string; hue: number; cover: CoverSpec; product: Tr; task: Tr
  publisher: { kind: 'brand' | 'agency'; agency?: string }
  pricePerPost: number; postsTotal: number; postsLeft: number | null; deliverable: Deliverable | null
  platforms: Platform[]; due: string; reserve: number; invited?: boolean; perk?: Tr
  asks: Tr[]; usage: Tr; style: string; styleWeights: Traits
  fix: Tr
  collab: Collab; adsMonths: number; minutes: number; window: [string, string] | null; applyBy: string
}
export type Collab = 'own' | 'ugc'

export const PRODUCT = 'roi'
export const AGENCY_DEMAND_NAME = 'Kinetik Media'
export const AGENCY_TALENT_NAME = 'Pulse Talent'

export const TRAITS: TraitKey[] = ['talksToCamera', 'naturalLight', 'handheld', 'humor', 'productEarly', 'fastCuts', 'polished', 'textOnScreen']

const traitsOf = (digits: string): Traits => Object.fromEntries(TRAITS.map((t, i) => [t, +digits[i] / 9])) as Traits

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const img = (id: number) => `assets/img/c-${id}.webp`
const GRADIENTS: [string, string][] = [['#ff5f6d', '#ffc371'], ['#4ca1af', '#c4e0e5'], ['#d97706', '#fbbf24'], ['#56ab2f', '#a8e063'], ['#ee9ca7', '#ffdde1'], ['#7b4397', '#dc2430'], ['#2193b0', '#6dd5ed']]

const DECK_ROWS: ReadonlyArray<readonly [string, string, number, Platform, number, number, string, string, string]> = [
  ['ioana-1', 'ioana', 64, 'tiktok', 21, 2400, '99969102', 'Testez băutura asta de trei zile. Verdictul:', 'Three days testing this drink. The verdict:'],
  ['maria-1', 'maria', 63, 'reels', 15, 48000, '02008498', 'Cafeaua perfectă în 3 pași', 'The perfect coffee in 3 steps'],
  ['bianca-1', 'bianca', 822, 'tiktok', 24, 5600, '98996312', 'Când copilul îți face recenzia la gustări', 'When your kid reviews the snacks'],
  ['radu-1', 'radu', 348, 'tiktok', 15, 86000, '13753949', 'Bucureștiul în 15 secunde', 'Bucharest in 15 seconds'],
  ['ioana-2', 'ioana', 816, 'tiktok', 12, 1900, '69978212', 'POV: vrei să filmezi apusul, dar ți-e sete', "POV: you want to film the sunset but you're thirsty"],
  ['cristina-1', 'cristina', 1027, 'reels', 35, 64000, '81117497', 'Rutina mea de seară, pas cu pas', 'My evening routine, step by step'],
  ['larisa-1', 'larisa', 326, 'tiktok', 11, 2800, '49949112', 'Ce beau când e frig afară', "What I drink when it's cold out"],
  ['paula-1', 'paula', 158, 'tiktok', 30, 42000, '21662938', 'Câte piese recunoști după o secundă?', 'How many songs can you name from one second?'],
  ['roxana-1', 'roxana', 1025, 'reels', 9, 3100, '48996314', 'Eu pe 2 ianuarie, după doar un pahar', 'Me on January 2nd after just one glass'],
  ['maria-2', 'maria', 1080, 'reels', 20, 31000, '03109699', 'Toast cu fructe pentru Revelion. Rețeta e în descriere', 'Fruit toast for New Year. Recipe in the caption'],
  ['ana-1', 'ana', 660, 'tiktok', 14, 1200, '57969211', 'Revelion acasă, varianta fără bani', "New Year's at home, the broke edition"],
  ['elena-1', 'elena', 778, 'reels', 18, 7200, '19412172', 'Seri lente de decembrie', 'Slow December evenings'],
  ['andrei-1', 'andrei', 395, 'shorts', 45, 19000, '92647648', 'Am testat cea mai scumpă cafea din oraș', 'I tried the most expensive coffee in town'],
  ['alexia-1', 'alexia', 817, 'tiktok', 8, 23000, '16837859', 'Ținuta zilei în 5 secunde', 'Outfit of the day in 5 seconds'],
]

const CREATOR_AGENCY: Record<string, string> = {
  bianca: AGENCY_TALENT_NAME,
  andrei: AGENCY_TALENT_NAME,
  larisa: AGENCY_TALENT_NAME,
  paula: AGENCY_TALENT_NAME,
  alexia: AGENCY_TALENT_NAME,
  darius: AGENCY_TALENT_NAME,
  stefan: AGENCY_TALENT_NAME,
  roxana: AGENCY_TALENT_NAME,
  maria: 'Vibe Roster',
  radu: 'Vibe Roster',
  cristina: 'Vibe Roster',
  tudor: 'Vibe Roster',
}

const CREATOR_ROWS: ReadonlyArray<readonly [string, string, string, string, number, Platform[], number, string, number[], number?]> = [
  ['ioana', 'Ioana Pop', 'ioana.filmeaza', 'Cluj', 812, ['tiktok', 'reels'], 2300, '99969102', [64, 816, 239], 64],
  ['andrei', 'Andrei Munteanu', 'andrei.gusta', 'București', 14200, ['shorts', 'tiktok'], 11000, '92647648', [395, 513, 1060], 1005],
  ['maria', 'Maria Stan', 'maria.studio', 'București', 41800, ['reels'], 36000, '02108498', [63, 1080, 26]],
  ['radu', 'Radu Ene', 'radu.taie', 'Iași', 22500, ['tiktok'], 61000, '13753949', [348, 352, 692]],
  ['elena', 'Elena Dobre', 'elena.lumina', 'Brașov', 6300, ['reels'], 5400, '19412172', [778, 65, 785]],
  ['bianca', 'Bianca Marin', 'bianca.zice', 'Timișoara', 2140, ['tiktok'], 4100, '98996312', [822, 838, 342], 822],
  ['vlad', 'Vlad Ionescu', 'vlad.desface', 'Constanța', 9870, ['shorts', 'tiktok'], 8800, '82657458', [3, 20, 319]],
  ['ana', 'Ana Georgescu', 'ana.acasa', 'Sibiu', 3400, ['tiktok', 'reels'], 2600, '57969211', [660, 823, 815], 823],
  ['cristina', 'Cristina Matei', 'cristina.glow', 'București', 48900, ['reels'], 52000, '81117497', [1027, 1068, 365], 1027],
  ['mihai', 'Mihai Popa', 'mihai.rade', 'Cluj', 31000, ['tiktok'], 44000, '75696857', [237, 1062, 22]],
  ['teodora', 'Teodora Ilie', 'teo.prin.oras', 'Iași', 1870, ['tiktok'], 1900, '78874232', [129, 390, 375]],
  ['sorin', 'Sorin Neagu', 'sorin.pecadru', 'Oradea', 12600, ['reels', 'shorts'], 9400, '09312384', [997, 550, 903]],
  ['larisa', 'Larisa Toma', 'larisa.mananca', 'București', 7900, ['tiktok'], 6100, '49949112', [326, 674, 493]],
  ['darius', 'Darius Florea', 'darius.antreneaza', 'Constanța', 19400, ['tiktok', 'shorts'], 27000, '53742968', [455, 662, 858]],
  ['irina', 'Irina Lungu', 'irina.lungu', 'Brașov', 1450, ['reels'], 1300, '79858112', [646, 777, 1012]],
  ['paula', 'Paula Stoica', 'paula.pe.scena', 'București', 27300, ['tiktok'], 39000, '21662938', [158, 836, 452], 836],
  ['alexia', 'Alexia Rusu', 'alexia.tinute', 'Cluj', 15800, ['tiktok', 'reels'], 17500, '16837859', [817, 758, 821]],
  ['stefan', 'Ștefan Barbu', 'stefan.gateste', 'Timișoara', 4600, ['tiktok', 'shorts'], 3800, '87868323', [999, 835, 102]],
  ['diana', 'Diana Sava', 'diana.dimineata', 'Sibiu', 2900, ['reels'], 2200, '19451171', [42, 225, 305]],
  ['tudor', 'Tudor Cristea', 'tudor.testeaza', 'Iași', 36500, ['shorts', 'tiktok'], 48000, '91246788', [1079, 454, 91]],
  ['roxana', 'Roxana Moldovan', 'roxi.rade', 'Craiova', 1230, ['reels', 'tiktok'], 2700, '48996314', [1025, 656, 669]],
  ['gabriel', 'Gabriel Dumitru', 'gabi.noaptea', 'București', 11200, ['tiktok'], 14000, '23564949', [195, 351, 828]],
  ['carmen', 'Carmen Vasile', 'carmen.vasile', 'Arad', 640, ['reels'], 900, '19926221', [633, 1011, 680]],
  ['ilinca', 'Ilinca Pavel', 'ilinca.zilnic', 'Galați', 5200, ['tiktok'], 4700, '89835235', [839, 602, 832]],
]

const deckClips: Clip[] = DECK_ROWS.map(([id, creatorId, pic, platform, seconds, views, t, ro, en]) => ({
  id, creatorId, img: img(pic), pic, platform, seconds, views, traits: traitsOf(t), hook: { ro, en },
}))

const portfolioClips: Clip[] = CREATOR_ROWS.flatMap(([cid, , , , , platforms, avgViews, look, pics], ci): Clip[] => {
  const rand = rng(ci * 7919 + 17)
  return pics.filter((p) => !deckClips.some((d) => d.pic === p)).map((pic, i) => ({
    id: `${cid}-p${i + 1}`, creatorId: cid, img: img(pic), pic, platform: platforms[i % platforms.length],
    seconds: 8 + Math.floor(rand() * 30), views: Math.round(avgViews * (0.6 + rand() * 0.9)),
    traits: Object.fromEntries(TRAITS.map((t, k) => [t, Math.min(1, Math.max(0, +look[k] / 9 + (rand() - 0.5) * 0.24))])) as Traits,
  }))
})

export const content: Clip[] = [...deckClips, ...portfolioClips]
export const contentById: Record<string, Clip> = Object.fromEntries(content.map((c) => [c.id, c]))
export const deck = deckClips.map((c) => c.id)

const mean = (list: Clip[]): Traits => Object.fromEntries(TRAITS.map((t) => [t, list.reduce((s, c) => s + c.traits[t], 0) / list.length])) as Traits

export const creators: Creator[] = CREATOR_ROWS.map(([id, name, handle, city, followers, platforms, avgViews, , pics, avatarPic], i): Creator => {
  const contentIds = pics.map((p) => content.find((c) => c.pic === p)!.id)
  return {
    id, name, handle, city, followers, platforms, avgViews, contentIds,
    tier: followers < 10000 ? 'micro' : 'medium',
    agency: CREATOR_AGENCY[id],
    indexedClips: contentIds.length,
    avatar: avatarPic ? { img: `assets/img/a-${avatarPic}.webp` } : { initials: name.split(' ').map((w) => w[0]).join(''), colors: GRADIENTS[i % GRADIENTS.length] },
    traits: mean(contentIds.map((cid) => contentById[cid])),
  }
})
export const creatorById: Record<string, Creator> = Object.fromEntries(creators.map((c) => [c.id, c]))
export const pulseRoster: Creator[] = creators.filter((c) => c.agency === AGENCY_TALENT_NAME)

export const ME = 'ioana'
export const ME_MEDIUM = 'andrei'
export const TODAY = '2026-12-12'


const centered = (traits: Traits) => TRAITS.map((t) => traits[t] * 2 - 1)

function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i] }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}

export function match(traits: Traits, weights: Traits): number {
  const w = TRAITS.map((t) => weights[t])
  return Math.max(0, Math.min(99, Math.round(cosine(centered(traits), w) * 100)))
}

export function summaryTraits(weights: Traits): { pos: TraitKey[]; neg: TraitKey[] } {
  const sorted = TRAITS.map((t) => [t, weights[t]] as [TraitKey, number]).sort((a, b) => b[1] - a[1])
  return {
    pos: sorted.filter(([, w]) => w > 0.15).slice(0, 3).map(([t]) => t),
    neg: sorted.filter(([, w]) => w < -0.15).slice(-1).map(([t]) => t),
  }
}

export const MATCH_MIN = 80
export const PICKS_NEEDED = 6


export const hero = {
  id: 'mira', brand: 'Mira Vânt',
  name: { ro: 'Lansare de single', en: 'New single launch' },
  start: '2026-12-01', end: '2026-12-31',
  postsTotal: 4, pricePerPost: 300, days: 31, today: 18, postsPerCreator: 1,
  invited: 4, accepted: 3, avgViewsPerPost: 1480,
  followers: [500, 50000], country: { ro: 'România', en: 'Romania' }, minAge: 18,
  mustHaves: [
    { ro: 'Piesa se aude cel puțin 10 secunde', en: 'The song plays for at least 10 seconds', check: { ro: 'piesa se aude 10 s', en: '10 s of music' } },
    { ro: 'Etichetezi @miravant', en: 'Tag @miravant', check: { ro: '@miravant', en: '@miravant' } },
    { ro: '#reclamă în descriere', en: '#ad in the caption', check: { ro: '#reclamă', en: '#ad' } },
  ],
}
export const bookingFee = (amount: number) => Math.round(amount * 10) / 100
export const brandTotal = (amount: number) => amount + bookingFee(amount)
export const LATER_DAY = '2026-12-30'

export function dailySeries(total: number, days: number = hero.today): number[] {
  const w = Array.from({ length: days }, (_, d) => Math.pow(d + 1, 1.5) * (1 + 0.16 * Math.sin(d * 1.9)))
  const sum = w.reduce((a, b) => a + b, 0)
  let cumulative = 0
  return w.map(weight => {
    const before = Math.round(cumulative)
    cumulative += weight / sum * total
    return Math.round(cumulative) - before
  })
}

export const campaignRoster = ['bianca', 'ilinca', 'larisa', 'roxana']


const campaignRows: Omit<Campaign, 'styleWeights' | 'fix'>[] = [
  {
    id: 'racoare', brand: 'Răcoare', hue: 15, cover: { kind: 'can', colors: ['#ffd6dc', '#c8102e', '#2fb36b'] },
    publisher: { kind: 'brand' },
    product: { ro: 'Răcoare, rodie și mentă, doza de 330 ml', en: 'Răcoare, pomegranate and mint, 330 ml can' },
    task: { ro: 'Filmează-ți pregătirile de Revelion cu o doză de Răcoare', en: 'Film your New Year prep with a can of Răcoare' },
    pricePerPost: 4, postsTotal: 30000, postsLeft: 8400, deliverable: 'own-account',
    platforms: ['tiktok', 'reels', 'shorts'], due: '2026-12-31', reserve: 3,
    asks: [
    { ro: 'Doza apare în primele 2 secunde', en: 'The can is on screen in the first 2 seconds' },
    { ro: '#Răcoare și #reclamă în descriere', en: '#Răcoare and #ad in the caption' },
    { ro: 'Nicio altă băutură în cadru', en: 'No other drinks in shot' },
  ],
    usage: { ro: 'Brandul poate folosi clipul în reclame 90 de zile.', en: 'The brand can use the clip in ads for 90 days.' },
    style: '89869112',
    collab: 'own', adsMonths: 3, minutes: 20, window: ['2027-01-05', '2027-01-12'], applyBy: '2026-12-26',
  },
  {
    id: 'mira', brand: 'Mira Vânt', hue: 300, cover: { kind: 'vinyl', colors: ['#3b1c78', '#b98cff', '#ffd76a'] },
    publisher: { kind: 'agency', agency: 'Global Records' },
    product: { ro: 'Piesa nouă "Lumini de oraș"', en: 'The new single "Lumini de oraș"' },
    task: { ro: 'Filmează un Reel de comedie pe noua piesă a Mirei', en: "Film a comedy Reel set to Mira's new single" },
    pricePerPost: hero.pricePerPost, postsTotal: hero.postsTotal, postsLeft: hero.postsTotal, deliverable: 'own-account',
    platforms: ['reels'], due: hero.end, reserve: hero.postsPerCreator,
    asks: hero.mustHaves.map(({ ro, en }) => ({ ro, en })),
    usage: { ro: 'Artista poate folosi clipul în reclame timp de 90 de zile.', en: 'The artist can run the video as an ad for 90 days.' },
    style: '99989102',
    collab: 'own', adsMonths: 3, minutes: 25, window: null, applyBy: '2026-12-26',
  },
  {
    id: 'ecou', brand: 'Ecou Fest', hue: 55, cover: { kind: 'festival', colors: ['#ff7a2f', '#ffd166', '#2b1640'] },
    publisher: { kind: 'brand' },
    product: { ro: 'Abonamente early bird pentru Ecou Fest 2027', en: 'Early bird passes for Ecou Fest 2027' },
    task: { ro: 'Arată ce porți la festival, de la cap la bocanci', en: 'Show your festival outfit, head to boots' },
    pricePerPost: 6, perk: { ro: 'plus un abonament', en: 'plus a festival pass' }, postsTotal: 8000, postsLeft: 5115, deliverable: 'own-account',
    platforms: ['tiktok', 'reels'], due: '2027-02-15', reserve: 2,
    asks: [{ ro: 'Ținuta completă în primele 3 secunde', en: 'The full outfit in the first 3 seconds' }, { ro: 'Spui la ce concert mergi', en: 'Say which show you are going to' }, { ro: '#EcouFest și #reclamă', en: '#EcouFest and #ad' }],
    usage: { ro: 'Festivalul poate repune clipul pe paginile lui 30 de zile.', en: 'The festival can repost the clip for 30 days.' },
    style: '68867636',
    collab: 'own', adsMonths: 1, minutes: 15, window: ['2027-02-17', '2027-02-28'], applyBy: '2027-02-01',
  },
  {
    id: 'roua', brand: 'Roua', hue: 185, cover: { kind: 'dropper', colors: ['#d4f3ef', '#1f8f86', '#e9c46a'] },
    publisher: { kind: 'agency', agency: AGENCY_DEMAND_NAME },
    product: { ro: 'Serul de noapte Roua, 30 ml', en: 'Roua night serum, 30 ml' },
    task: { ro: 'Rutina ta de seară, cu serul Roua în prim-plan', en: 'Your evening routine, with Roua serum up close' },
    pricePerPost: 12, postsTotal: 2000, postsLeft: 1380, deliverable: 'brand-page',
    platforms: ['reels', 'tiktok'], due: '2026-12-20', reserve: 1,
    asks: [{ ro: 'Lumină naturală, fără filtre', en: 'Natural light, no filters' }, { ro: 'Arăți textura pe mână', en: 'Show the texture on your hand' }, { ro: 'Niciun alt produs în cadru', en: 'No other products in shot' }],
    usage: { ro: 'Brandul publică și folosește clipul în reclame 6 luni.', en: 'The brand posts the clip and runs it in ads for 6 months.' },
    style: '89749532',
    collab: 'ugc', adsMonths: 6, minutes: 30, window: null, applyBy: '2026-12-16',
  },
  {
    id: 'pachetel', brand: 'Pachețel', hue: 140, cover: { kind: 'bag', colors: ['#dff5d8', '#2e7d32', '#ff8a3d'] },
    publisher: { kind: 'brand' },
    product: { ro: 'Livrare de mâncare în 30 de minute', en: 'Food delivered in 30 minutes' },
    task: { ro: 'Desfaci comanda și guști prima îmbucătură', en: 'Unbox your order and take the first bite' },
    pricePerPost: 4, postsTotal: 12000, postsLeft: 9870, deliverable: 'brand-page',
    platforms: ['tiktok', 'shorts'], due: '2026-12-31', reserve: 3,
    asks: [{ ro: 'Punga se vede în primele 2 secunde', en: 'The bag is on screen in the first 2 seconds' }, { ro: 'Spui ce ai comandat', en: 'Say what you ordered' }, { ro: 'Niciun alt brand de livrare în cadru', en: 'No other delivery brand in shot' }],
    usage: { ro: 'Brandul publică clipul și îl folosește în reclame 3 luni.', en: 'The brand posts the clip and runs it in ads for 3 months.' },
    style: '88878435',
    collab: 'ugc', adsMonths: 3, minutes: 20, window: null, applyBy: '2026-12-18',
  },
  {
    id: 'siret', brand: 'Șiret', hue: 255, cover: { kind: 'sneaker', colors: ['#dfe8ff', '#2f5bd3', '#ff5a5f'] },
    publisher: { kind: 'agency', agency: 'Spark Studio' },
    product: { ro: 'Pantofii sport Șiret Pas 2', en: 'Șiret Pas 2 sneakers' },
    task: { ro: 'Primul pas în pantofii noi, filmat afară', en: 'Your first steps in the new pair, shot outside' },
    pricePerPost: 10, perk: { ro: 'și păstrezi perechea', en: 'and you keep the pair' }, postsTotal: 3000, postsLeft: 2140, deliverable: 'brand-page',
    platforms: ['reels', 'tiktok'], due: '2027-01-20', reserve: 1,
    asks: [{ ro: 'Filmezi afară, la lumina zilei', en: 'Shoot outside in daylight' }, { ro: 'Pantofii în prim-plan 3 secunde', en: 'The shoes up close for 3 seconds' }, { ro: 'Niciun alt logo vizibil', en: 'No other logos in view' }],
    usage: { ro: 'Brandul publică clipul și îl folosește în reclame 90 de zile.', en: 'The brand posts the clip and runs it in ads for 90 days.' },
    style: '57867636',
    collab: 'ugc', adsMonths: 3, minutes: 20, window: null, applyBy: '2027-01-12',
  },
]
const FIX: Record<string, Tr> = {
  racoare: { ro: 'Doza apare la 3,4 s. Mut-o înainte de 2 s.', en: 'The can appears at 3.4 s. Move it before 2 s.' },
  mira: { ro: 'Piesa începe la 4 s și ține 7 s. Las-o să se audă cel puțin 10 s.', en: 'The song starts at 4 s and plays for 7 s. Let it play for at least 10 s.' },
  ecou: { ro: 'Ținuta completă apare la 4,2 s. Arat-o înainte de 3 s.', en: 'The full outfit appears at 4.2 s. Show it before 3 s.' },
  roua: { ro: 'Lumina din cadru e artificială. Filmează lângă fereastră.', en: 'The light in shot is artificial. Film next to a window.' },
  pachetel: { ro: 'Punga apare la 3,4 s. Mut-o înainte de 2 s.', en: 'The bag appears at 3.4 s. Move it before 2 s.' },
  siret: { ro: 'Pantofii apar în prim-plan doar 1,5 s. Ține-i 3 s.', en: 'The shoes are up close for only 1.5 s. Hold them for 3 s.' },
}
export const campaigns: Campaign[] = campaignRows.map((c) => ({ ...c, fix: FIX[c.id], styleWeights: Object.fromEntries(TRAITS.map((t, i) => [t, (+c.style[i] / 9) * 2 - 1])) as Traits }))
export const campaignById: Record<string, Campaign> = Object.fromEntries(campaigns.map((c) => [c.id, c]))

export interface PastGig { id: string; brand: string; hue: number; cover: CoverSpec; task: Tr; posts: number; price: number; status: 'paid' | 'approved'; date: string }
export const pastGigs: PastGig[] = [
  { id: 'frunza', brand: 'Frunză', hue: 145, cover: { kind: 'can', colors: ['#dcf5e3', '#1d7a46', '#f2c14e'] }, task: { ro: 'Ceai rece la birou', en: 'Iced tea at the office' }, posts: 8, price: 4, status: 'paid', date: '2026-12-04' },
  { id: 'miez', brand: 'Brutăria Miez', hue: 75, cover: { kind: 'bag', colors: ['#fbf0d2', '#b5761b', '#7a4a12'] }, task: { ro: 'Primul cozonac al sezonului', en: 'The first sweet bread of the season' }, posts: 3, price: 5, status: 'approved', date: '2026-12-15' },
]
