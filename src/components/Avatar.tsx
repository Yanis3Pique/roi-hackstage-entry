import type { CSSProperties } from 'react'
import { Avatar as SdkAvatar, AvatarFallback, AvatarImage } from '@ui-sdk/react/avatar'
import type { Creator } from '../data.ts'

export function Avatar({ c, size = 24 }: { c: Creator; size?: number }) {
  if (c.avatar.img) {
    return (
      <SdkAvatar className="av" style={{ '--s': `${size}px` } as CSSProperties}>
        <AvatarImage src={c.avatar.img} alt="" width={size} height={size} draggable={false} />
      </SdkAvatar>
    )
  }
  const [a1, a2] = c.avatar.colors!
  return (
    <SdkAvatar className="av" style={{ '--s': `${size}px`, '--a1': a1, '--a2': a2 } as CSSProperties} aria-hidden="true">
      <AvatarFallback>{c.avatar.initials}</AvatarFallback>
    </SdkAvatar>
  )
}

export function Heads({ list, size = 16 }: { list: Creator[]; size?: number }) {
  return <span className={`heads${size === 24 ? ' is-24' : ''}`}>{list.map((c) => <Avatar key={c.id} c={c} size={size} />)}</span>
}
