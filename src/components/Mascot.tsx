import { useId } from 'react'
import type { CSSProperties } from 'react'
import { mascotSvg } from '../art/mascot.ts'

export function Mascot({ className = '', style }: { className?: string; style?: CSSProperties }) {
  const uid = `mc${useId().replace(/[^\w-]/g, '')}`
  return <span className={`mascot ${className}`.trim()} style={style} aria-hidden="true" dangerouslySetInnerHTML={{ __html: mascotSvg(uid) }} />
}
