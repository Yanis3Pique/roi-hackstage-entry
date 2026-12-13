import * as D from '../data.ts'
import type { Traits } from '../data.ts'
import { t } from '../i18n.ts'

export function summaryText(w: Traits): string {
  const { pos, neg } = D.summaryTraits(w)
  const [a, b, c] = pos.map((k) => t(`p_${k}`))
  if (!pos.length) return t('summaryNone')
  const lead = pos.length === 3 ? t('summary3', { a, b, c }) : pos.length === 2 ? t('summary2', { a, b }) : t('summary1', { a })
  return neg.length ? `${lead} ${t(`n_${neg[0]}`)}` : lead
}
