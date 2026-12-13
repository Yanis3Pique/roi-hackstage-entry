import { store } from './store.ts'

export function keyAllowed(e: KeyboardEvent): boolean {
  if ((e.target as Element | null)?.closest?.('input, textarea, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return false
  const o = store.get().overlay
  if (o && o.kind !== 'invite' && e.key.startsWith('Arrow')) return false
  if (o?.kind === 'invite') return false
  return true
}
