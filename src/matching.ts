import catalog from '../fixtures/ui/catalog.json' with { type: 'json' }
import { TRAITS, hero, campaignById } from './data.ts'
import type { Swipe, Traits, TraitKey, Verdict } from './data.ts'
import { t, tr } from './i18n.ts'
import type { Brief } from './store.ts'

export interface Recommendation {
  creatorId: string
  score: number
  supportingClipIds: string[]
  reasons: string[]
}

export interface Feedback {
  preferences: Record<TraitKey, number | null>
  nextClipId: string | null
  creatorRanking: Recommendation[]
}

export function campaignRequest(b: Brief) {
  return {
    brandId: hero.id,
    title: b.title.trim() || tr(hero.name),
    description: [b.product.trim() || tr(campaignById[hero.id].product), b.description.trim() || t('whatText'), ...(b.rules ?? [])].join(' '),
    categories: ['music', 'comedy'],
    platforms: b.platforms,
    deliverable: { format: 'video_vertical', countPerCreator: b.perCreator },
    paidSlots: b.posts,
    feePerCreator: { amountMinor: b.price * b.perCreator * 100, currency: 'EUR' },
    deliveryDeadline: b.deadline + 'T23:59:59+02:00',
    terms: {
      publishOnCreatorAccount: b.deliverable === 'own-account',
      organicRepostDays: 0, paidAdsDays: b.usageRights ? 90 : 0,
      rawFilesIncluded: false, revisionRounds: 1, paymentDueDaysAfterApproval: 2,
    },
  }
}

const words = (s: string) => new Set(s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu))
const docs = catalog.map(r => words([r.caption, r.transcript].join(' ')))
const weights: Record<Verdict, number> = { pass: -1, like: 1, super: 2 }
const byId = new Map(catalog.map(row => [row.id, row]))
const centers = TRAITS.map(key => catalog.reduce((sum, r) => sum + r.traits[key], 0) / catalog.length)
const percentiles = (values: number[]) => values.map(v =>
  values.reduce((n, other) => n + (other < v ? 1 : other === v ? .5 : 0), 0) / values.length)

export function samplePreferences(swipes: Swipe[]): Traits {
  const count = swipes.reduce((total, s) => total + Math.abs(weights[s.verdict]), 0)
  return Object.fromEntries(TRAITS.map((key, j) => {
    const total = swipes.reduce((sum, s) => sum + weights[s.verdict] * (byId.get(s.id)!.traits[key] - centers[j]), 0)
    return [key, total / (3 + count)]
  })) as Traits
}

export function rankSamples(brief: Pick<ReturnType<typeof campaignRequest>, 'title' | 'description' | 'categories'>, votes: Swipe[]): Feedback {
  const query = words(brief.title + ' ' + brief.description)
  const lexical = percentiles(docs.map(doc => {
    const common = [...doc].filter(word => query.has(word)).length
    return common / Math.max(1, Math.sqrt(doc.size * query.size))
  }))
  const style = samplePreferences(votes)
  const visual = percentiles(catalog.map(row => TRAITS.reduce((sum, k, j) => sum + (row.traits[k] - centers[j]) * style[k], 0)))
  const hasStyle = TRAITS.some(k => style[k] !== 0)
  const rows = catalog.map((row, i) => ({
    row,
    score: hasStyle ? .8 * lexical[i] + .2 * visual[i] : lexical[i],
    common: row.categories.filter(c => brief.categories.includes(c)).sort(),
  })).sort((a, b) => b.score - a.score || b.common.length - a.common.length || a.row.id.localeCompare(b.row.id))
  const seen = new Map(votes.map(s => [s.id, s.verdict]))
  const evidence = new Map<string, typeof rows>()
  for (const entry of rows) {
    const { id, creatorId } = entry.row
    if (seen.get(id) === 'pass') continue
    const best = evidence.get(creatorId) ?? []
    if (best.length < 3) best.push(entry)
    evidence.set(creatorId, best)
  }
  const creatorRanking = [...evidence].map(([creatorId, best]) => {
    const common = best[0].common
    return {
      creatorId, score: best.reduce((sum, entry) => sum + entry.score, 0) / best.length,
      supportingClipIds: best.map(e => e.row.id),
      reasons: [...(common.length ? ['Categorii comune: ' + common.join(', ')] : []), ...best.flatMap(e => e.row.caption ? [e.row.caption] : [])],
    }
  }).sort((a, b) => b.score - a.score)
  return {
    preferences: votes.length ? style : Object.fromEntries(TRAITS.map(k => [k, null])) as Feedback['preferences'],
    nextClipId: rows.find(({ row }) => row.swipable && !seen.has(row.id))?.row.id ?? null,
    creatorRanking,
  }
}
