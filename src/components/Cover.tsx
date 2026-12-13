import type { CSSProperties, ElementType, HTMLAttributes } from 'react'
import { useId } from 'react'
import { coverSvg } from '../art/covers.ts'
import type { CoverSpec } from '../data.ts'
import { useArt } from '../hooks.ts'

type Props = HTMLAttributes<HTMLElement> & { cover: CoverSpec; brand: string; as?: ElementType; style?: CSSProperties; [k: `data-${string}`]: string | undefined }

export function Cover({ cover, brand, as: Tag = 'div', ...rest }: Props) {
  const art = useArt()
  const uid = `cv${useId().replace(/[^\w-]/g, '')}`
  return (
    <Tag {...rest}>
      <span className="cover-in" dangerouslySetInnerHTML={{ __html: coverSvg(art, cover.kind, cover.colors, brand, uid) }} />
    </Tag>
  )
}
