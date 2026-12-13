import { useState } from 'react'
import type { ReactNode } from 'react'

export function View({ children }: { children: ReactNode }) {
  const [entering, setEntering] = useState(true)
  return (
    <main id="view" className={entering ? 'view is-enter' : 'view'} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setEntering(false) }}>
      {children}
    </main>
  )
}
