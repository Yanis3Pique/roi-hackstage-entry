const BODY: ReadonlyArray<readonly [number, number, number]> = [[21, 25, 11], [9, 12, 6.5], [31, 10, 5]]

export function mascotSvg(uid: string): string {
  const w = BODY.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')
  return `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><defs><linearGradient id="${uid}" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="36" y2="38"><stop offset="0" style="stop-color:var(--brand-1,#d9480f)"/><stop offset=".36" style="stop-color:var(--brand-2,#f97316)"/><stop offset=".62" style="stop-color:var(--brand-3,#f59e0b)"/><stop offset="1" style="stop-color:var(--brand-4,#facc15)"/></linearGradient></defs>`
    + `<g fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round">${w}</g>`
    + `<g fill="url(#${uid})">${w}</g>`
    + `<g class="m-eyes"><circle cx="17" cy="25" r="2.3" fill="#151515"/><circle cx="25.4" cy="25" r="2.3" fill="#151515"/><circle cx="17.7" cy="24.2" r=".7" fill="#fff"/><circle cx="26.1" cy="24.2" r=".7" fill="#fff"/></g></svg>`
}
