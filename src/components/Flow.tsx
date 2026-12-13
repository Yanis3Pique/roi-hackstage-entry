import NumberFlow from '@number-flow/react'
import type { Format } from '@number-flow/react'
import { useLang } from '../hooks.ts'
import { locale } from '../i18n.ts'

const NF: Record<string, Format> = {
  num: {}, plus: { signDisplay: 'always' }, signed: { signDisplay: 'never' },
  eur: { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 2 },
  compact: { notation: 'compact', maximumFractionDigits: 1 },
  pct: { maximumFractionDigits: 0 },
}
export type FlowFmt = 'num' | 'plus' | 'signed' | 'eur' | 'compact' | 'pct'

type Props = { value: number; fmt: FlowFmt; animated?: boolean; id?: string; [k: `data-${string}`]: string | undefined }

export function Flow({ value, fmt, animated = true, ...rest }: Props) {
  const lang = useLang()
  let v = value, prefix: string | undefined, suffix: string | undefined
  if (fmt === 'signed') { prefix = value > 0 ? '+' : value < 0 ? '−' : ''; v = Math.abs(value) }
  if (fmt === 'pct') { suffix = '%'; v = value * 100 }
  return <NumberFlow key={lang} value={v} locales={locale()} format={NF[fmt]} prefix={prefix} suffix={suffix} animated={animated} data-fmt={fmt} {...rest} />
}
