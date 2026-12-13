export const SPRING_EXIT = { k: 25, c: 10 } as const
export const SPRING_BACK = { k: 520, c: 40 } as const
export const SUBSTEPS = 4
export const DT_CAP = 0.032
export const EXIT_CAP_MS = 700
export const EXIT_MIN_V = 900
export const KEY_V = 1500
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const REWIND_MS = 420
export const REWIND_STAGGER_MS = 110
export const FLIP_MS = 320

export interface Axis { x: number; y: number; vx: number; vy: number }

export function stepSpring(p: Axis, tx: number, ty: number, k: number, c: number, dt: number): Axis {
  const h = dt / SUBSTEPS
  let { x, y, vx, vy } = p
  for (let i = 0; i < SUBSTEPS; i++) {
    vx += (-k * (x - tx) - c * vx) * h; vy += (-k * (y - ty) - c * vy) * h
    x += vx * h; y += vy * h
  }
  return { x, y, vx, vy }
}
