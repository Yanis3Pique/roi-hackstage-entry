import { t } from '../i18n.ts'
import type { GigStatus } from '../derive.ts'

const STEPS: GigStatus[] = ['checked', 'review', 'approved', 'posted', 'paid']

export function GigSteps({ status }: { status: GigStatus }) {
  const at = STEPS.indexOf(status)
  return (
    <ol className="gig-steps" aria-label={t('stepsLabel')}>
      {STEPS.map((s, i) => (
        <li key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : undefined} aria-current={i === at ? 'step' : undefined}>
          <i aria-hidden="true" /><span>{t(`st_${s}`)}</span>
        </li>
      ))}
    </ol>
  )
}
