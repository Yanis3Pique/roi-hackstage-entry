export type CoverKind = 'can' | 'vinyl' | 'festival' | 'dropper' | 'bag' | 'sneaker'
export type CoverStyle = 'packshot' | 'poster' | 'glow' | 'sticker'
export const COVER_STYLES: ReadonlyArray<{ id: CoverStyle; ro: string; en: string }> = [
  { id: 'sticker', ro: 'Autocolant', en: 'Sticker' },
  { id: 'glow', ro: 'Aură', en: 'Glow' },
  { id: 'poster', ro: 'Afiș', en: 'Poster' },
  { id: 'packshot', ro: 'Produs', en: 'Packshot' },
]
type Rgb = [number, number, number]
type Colors = readonly [string, string, string]

const INK = '#151515'
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

function rgb(c: string): Rgb {
  let h = c.replace('#', '')
  if (h.length === 3) h = [...h].map((x) => x + x).join('')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
}
const hex = (v: readonly number[]) => '#' + v.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')
export function mix(c1: string, c2: string, t: number): string {
  const a = rgb(c1), b = rgb(c2)
  return hex(a.map((x, i) => x + (b[i] - x) * t))
}
export function lightness(c: string): number {
  const [r, g, b] = rgb(c).map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(c1: string, c2: string): number {
  const a = lightness(c1), b = lightness(c2)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
const fg = (bg: string) => (contrast('#fff', bg) >= contrast(INK, bg) ? '#fff' : INK)
function fit(c: string, bg: string, min = 4.5): string {
  const t = fg(bg)
  for (let i = 0; i <= 20; i++) {
    const x = mix(c, t, i / 20)
    if (contrast(x, bg) >= min) return x
  }
  return t
}
const n1 = (v: number) => String(Math.round(v * 10) / 10)
const frame = (label: string, body: string) =>
  `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label)}">${body}</svg>`
const FONT = 'font-family="Geist, sans-serif"'
const ZUMZET = 'font-family="Zumzet, Geist, sans-serif"'
function shortWord(up: string): string {
  const w = up.split(' ')
  return w.length > 1 && w[1].length < w[0].length ? w[1] : w[0]
}

export function coverSvg(style: CoverStyle, kind: CoverKind, colors: readonly [string, string, string], label: string, uid: string): string {
  if (style === 'poster') return poster(kind, colors, label)
  if (style === 'glow') return glow(kind, colors, label, uid)
  if (style === 'sticker') return sticker(kind, colors, label, uid)
  return packshot(kind, colors, label, uid)
}

function packshot(kind: CoverKind, [g, m, a]: Colors, label: string, id: string): string {
  const up = label.toUpperCase()
  const svg = (body: string) => `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label)}">${body}</svg>`
  if (kind === 'can') return svg(`<rect width="100" height="100" fill="${g}"/><circle cx="76" cy="28" r="20" fill="${m}" opacity=".08"/><circle cx="18" cy="78" r="24" fill="${a}" opacity=".14"/>
    <g fill="none" stroke="#fff" stroke-width=".9"><circle cx="71" cy="34" r="2.2"/><circle cx="76" cy="44" r="1.4"/><circle cx="27" cy="36" r="1.7"/><circle cx="66" cy="22" r="1.1"/><circle cx="31" cy="27" r="1"/></g>
    <path d="M31 72c-9-2-13-11-10-19 8 1 14 9 10 19z" fill="${a}"/><path d="M31 72c-3-6-5-10-9-16" stroke="#000" stroke-opacity=".18" stroke-width=".8" fill="none"/>
    <path d="M70 70c8-4 10-13 6-20-7 3-11 12-6 20z" fill="${a}" opacity=".85"/>
    <rect x="38" y="25" width="24" height="52" rx="5" fill="${m}"/><rect x="39.5" y="21.5" width="21" height="6" rx="3" fill="#dadada"/><rect x="38" y="28" width="24" height="2" fill="#000" opacity=".14"/><rect x="38" y="71" width="24" height="2" fill="#000" opacity=".14"/>
    <rect x="41.4" y="31" width="3" height="38" rx="1.5" fill="#fff" opacity=".3"/><text x="50" y="41.5" text-anchor="middle" font-family="Geist, sans-serif" font-weight="600" font-size="3.9" letter-spacing=".7" fill="#fff">${esc(up)}</text>
    <circle cx="50" cy="54" r="7.2" fill="#fff" opacity=".94"/><text x="50" y="57" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="8.5" fill="${m}">${esc(label[0].toLowerCase())}</text>
    <g fill="${m}"><circle cx="58" cy="84" r="2.3"/><circle cx="63.5" cy="81" r="1.8"/><circle cx="41" cy="85" r="2"/><circle cx="36" cy="82" r="1.4"/></g>`)
  if (kind === 'vinyl') return svg(`<defs><radialGradient id="${id}" cx=".7" cy=".3" r=".9"><stop offset="0" stop-color="${m}" stop-opacity=".55"/><stop offset="1" stop-color="${g}" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="${g}"/><rect width="100" height="100" fill="url(#${id})"/>
    <circle cx="64" cy="50" r="28" fill="#141414"/><g fill="none" stroke="#2c2c2c" stroke-width=".7"><circle cx="64" cy="50" r="24"/><circle cx="64" cy="50" r="20"/><circle cx="64" cy="50" r="16"/></g><path d="M46 31a25 25 0 0 1 13-7" stroke="#444" stroke-width="1.4" fill="none"/>
    <circle cx="64" cy="50" r="8" fill="${a}"/><circle cx="64" cy="50" r="1.3" fill="#141414"/>
    <rect x="15" y="22" width="46" height="56" rx="2" fill="${m}"/><circle cx="38" cy="44" r="11" fill="#fff6d6"/><circle cx="42.5" cy="40.5" r="10" fill="${m}"/>
    <g fill="#fff"><circle cx="22" cy="30" r=".8"/><circle cx="53" cy="29" r=".7"/><circle cx="27" cy="51" r=".6"/><circle cx="54" cy="47" r=".8"/></g>
    <text x="19.5" y="66" font-family="Geist, sans-serif" font-weight="600" font-size="5.2" letter-spacing=".9" fill="${g}">${esc(up)}</text><text x="19.5" y="72.5" font-family="Georgia, serif" font-style="italic" font-size="5" fill="${g}">Lumini de oraș</text>`)
  if (kind === 'festival') return svg(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${g}"/><stop offset="1" stop-color="${m}"/></linearGradient></defs><rect width="100" height="100" fill="url(#${id})"/>
    <circle cx="50" cy="62" r="20" fill="${m}"/><g fill="#fff" opacity=".16"><path d="M30 58 6 100h14z"/><path d="M70 58 94 100H80z"/><path d="M50 56 40 100h20z"/></g>
    <path d="M18 66l8-12h48l8 12z" fill="${a}"/><rect x="12" y="66" width="76" height="34" fill="${a}"/>
    <g fill="#1a0d29"><circle cx="16" cy="88" r="5"/><circle cx="27" cy="86" r="4.6"/><circle cx="38" cy="89" r="5"/><circle cx="50" cy="86" r="4.8"/><circle cx="62" cy="88" r="5"/><circle cx="73" cy="86" r="4.6"/><circle cx="84" cy="89" r="5"/><rect x="8" y="88" width="84" height="12"/><path d="M46 80l-3-9M44 72l-2-3M68 81l2-10M70 72l1-3" stroke="#1a0d29" stroke-width="2" stroke-linecap="round"/></g>
    <path d="M8 34c14 6 28 8 42 8s28-2 42-8" stroke="#fff" stroke-opacity=".6" stroke-width=".6" fill="none"/><g fill="#fff"><path d="M16 37l2 5 2-4z"/><path d="M30 40.5l2 5 2-4.4z"/><path d="M66 40.5l2 5 2-4.4z"/><path d="M80 37l2 5 2-4z"/></g>
    <text x="50" y="22" text-anchor="middle" font-family="Geist, sans-serif" font-weight="600" font-size="12" letter-spacing="1.6" fill="#fff">${esc(up.split(' ')[0])}</text><text x="50" y="29.5" text-anchor="middle" font-family="Geist, sans-serif" font-weight="500" font-size="4.2" letter-spacing="2" fill="#fff">FEST · 2027</text>`)
  if (kind === 'dropper') return svg(`<rect width="100" height="100" fill="${g}"/><circle cx="72" cy="30" r="20" fill="#fff" opacity=".55"/><circle cx="24" cy="76" r="16" fill="${m}" opacity=".08"/>
    <path d="M22 58c0 3.3-2.2 5.5-4.5 5.5S13 61.3 13 58c0-3.4 4.5-9 4.5-9s4.5 5.6 4.5 9z" fill="${m}" opacity=".45"/><path d="M84 66c0 2.4-1.6 4-3.3 4s-3.3-1.6-3.3-4 3.3-6.5 3.3-6.5 3.3 4.1 3.3 6.5z" fill="${m}" opacity=".35"/>
    <rect x="36" y="44" width="28" height="36" rx="7" fill="${m}"/><rect x="42" y="38" width="16" height="9" rx="2" fill="${m}"/><rect x="43" y="25" width="14" height="15" rx="3" fill="${a}"/><rect x="46" y="16" width="8" height="10.5" rx="4" fill="#2b2b2b"/>
    <rect x="39.5" y="47" width="3" height="29" rx="1.5" fill="#fff" opacity=".3"/><rect x="41" y="56" width="18" height="15" rx="2" fill="#fff" opacity=".93"/><text x="50" y="65.5" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="6.4" fill="${m}">${esc(label.toLowerCase())}</text>`)
  if (kind === 'bag') return svg(`<rect width="100" height="100" fill="${g}"/><circle cx="78" cy="78" r="22" fill="${m}" opacity=".08"/>
    <g fill="none" stroke="${m}" stroke-opacity=".35" stroke-width="1.4" stroke-linecap="round"><path d="M44 22c-3-3 3-5 0-8"/><path d="M50 21c-3-3 3-5 0-8"/><path d="M56 22c-3-3 3-5 0-8"/></g>
    <path d="M40 38c0-8 4-12 10-12s10 4 10 12" stroke="#8a5a2b" stroke-width="2.4" fill="none"/>
    <path d="M28 36h44l4 46H24z" fill="#d9a46a"/><path d="M28 36h44l-1.4 7H29.4z" fill="#c48c52"/><path d="M24 82h52l-1 3H25z" fill="#b9814a"/>
    <circle cx="50" cy="61" r="10.5" fill="${m}"/><text x="50" y="65" text-anchor="middle" font-family="Geist, sans-serif" font-weight="600" font-size="11" fill="#fff">${esc(label[0])}</text>
    <rect x="70" y="66" width="20" height="16" rx="2" fill="${a}"/><rect x="70" y="66" width="20" height="4" rx="1" fill="#000" opacity=".12"/>`)
  return svg(`<rect width="100" height="100" fill="${g}"/><circle cx="24" cy="28" r="18" fill="#fff" opacity=".6"/><ellipse cx="50" cy="75" rx="36" ry="4" fill="#000" opacity=".08"/>
    <path d="M14 64c0-9 5-17 12-19l9 6c7 4 14 5 22 5 11 0 21 3 27 9l1 3H14z" fill="#fff" stroke="${m}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M15 64h71c2.5 0 4 1.6 4 4v1c0 2.2-1.6 3.6-3.6 3.6H17.5c-2.2 0-3.5-1.5-3.5-3.5V66c0-1.2.4-2 1-2z" fill="#fff" stroke="${m}" stroke-width="1.3"/><rect x="15" y="66.5" width="74" height="2.2" fill="${a}"/>
    <path d="M32 50l7 4M35.5 46.8l7 4M39 43.6l7 4" stroke="${m}" stroke-width="1.4" stroke-linecap="round"/><path d="M15 58l-2-7 7-2.5" fill="${a}"/><circle cx="62" cy="59.5" r="4.2" fill="${m}"/>
    <text x="50" y="24" text-anchor="middle" font-family="Geist, sans-serif" font-weight="600" font-size="10.5" letter-spacing="2" fill="${m}">${esc(up)}</text><text x="50" y="31" text-anchor="middle" font-family="Geist, sans-serif" font-weight="500" font-size="4.2" letter-spacing="1.6" fill="${m}">PAS 2</text>`)
}

const META: Record<CoverKind, string> = { can: '330 ML', vinyl: 'LUMINI DE ORAȘ', festival: 'FEST · 2027', dropper: 'SER · 30 ML', bag: 'COPT AZI', sneaker: 'PAS 2' }
const POSTER_AT: Record<CoverKind, [number, number]> = { can: [62, 34], vinyl: [60, 34], festival: [64, 35], dropper: [60, 34], bag: [63, 34], sneaker: [61, 35] }

function posterPicto(kind: CoverKind, w: string, ac: string, m: string): string {
  if (kind === 'can') return `<rect x="-10" y="-20" width="20" height="40" rx="5" fill="${w}"/><rect x="-10" y="-6" width="20" height="12" fill="${ac}"/><rect x="-7" y="-23.5" width="14" height="5.5" rx="2.7" fill="${ac}"/><circle cx="17" cy="-9" r="3.2" fill="${w}"/><circle cx="-16.5" cy="6" r="2.2" fill="${w}"/>`
  if (kind === 'vinyl') return `<circle r="22" fill="${w}"/><circle r="14.5" fill="${mix(w, m, 0.22)}"/><circle r="8" fill="${ac}"/><circle r="1.8" fill="${m}"/>`
  if (kind === 'festival') return `<path d="M-22 18 0-18 22 18z" fill="${w}"/><path d="M0-18 8 18h-16z" fill="${ac}"/><path d="M-5 18 0 6l5 12z" fill="${m}"/><rect x="-.7" y="-27" width="1.4" height="10" fill="${w}"/><path d="M.7-27 9-24 .7-21z" fill="${ac}"/>`
  if (kind === 'dropper') return `<rect x="-19" y="-3" width="26" height="25" rx="7" fill="${w}"/><rect x="-12.5" y="-9" width="13" height="8" fill="${w}"/><rect x="-13.5" y="-10" width="15" height="4" rx="1" fill="${ac}"/><rect x="-11" y="-22" width="9" height="13" rx="4.5" fill="${ac}"/><rect x="-14" y="5" width="15" height="9" rx="2" fill="${m}"/><path d="M17-15c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z" fill="${w}"/>`
  if (kind === 'bag') { const lf = contrast(ac, w) < 2 ? '#fff' : ac; return `<ellipse cx="-3" cy="-12" rx="12" ry="8" fill="${lf}" transform="rotate(-16 -3 -12)"/><ellipse cx="9" cy="-13" rx="9" ry="6.5" fill="${mix(lf, m, 0.25)}" transform="rotate(14 9 -13)"/><path d="M-16-10h32l3 32h-38z" fill="${w}"/><path d="M-16-10h32l.5 6h-33z" fill="${ac}"/><circle cy="10" r="6" fill="${ac}"/>` }
  return `<path d="M-22 12v-16q0-5 5-5h7l6-5q12 4 19 14 7 3 7 8v4z" fill="${w}"/><rect x="-23" y="11" width="46" height="8" rx="4" fill="${ac}"/><circle cx="-12" cy="3" r="4.5" fill="${ac}"/><g fill="${m}"><rect x="-2" y="-11" width="2.6" height="7" rx="1.3" transform="rotate(-35 -1 -8)"/><rect x="3.5" y="-8" width="2.6" height="7" rx="1.3" transform="rotate(-35 4.5 -5)"/><rect x="9" y="-4" width="2.6" height="7" rx="1.3" transform="rotate(-35 10 -1)"/></g>`
}

function poster(kind: CoverKind, [g, m, a]: Colors, label: string): string {
  const word = shortWord(label.toUpperCase())
  const fs = Math.max(20, Math.min(28, Math.round(100 / (word.length * 0.66))))
  const [cx, cy] = POSTER_AT[kind]
  const w = fg(m), ac = fit(a, m)
  const onA = fg(a), onG = fg(g)
  const body = `<rect width="100" height="100" fill="${g}"/><rect y="64" width="100" height="36" fill="${a}"/>
    <circle cx="${cx}" cy="${cy}" r="30" fill="${m}"/><g transform="translate(${cx} ${cy})">${posterPicto(kind, w, ac, m)}</g>
    <path d="M12 14v46" stroke="${onG}" stroke-width=".5"/>
    <text transform="translate(8.6 60) rotate(-90)" ${FONT} font-weight="600" font-size="3.6" letter-spacing="1.2" fill="${onG}">${META[kind]}</text>
    <text x="5" y="83" ${ZUMZET} font-weight="800" font-size="${fs}" letter-spacing="-.5" fill="${onA}">${esc(word)}</text>`
  return frame(label, body)
}

type Orb = [number, number, number, 0 | 1 | 2]
const ORBS: Record<CoverKind, Orb[]> = {
  can: [[92, 8, 64, 0], [6, 62, 56, 1], [58, 104, 62, 2]],
  vinyl: [[8, 10, 66, 0], [96, 76, 58, 1], [70, -6, 48, 2]],
  festival: [[50, 108, 66, 1], [-4, 34, 54, 0], [104, 22, 52, 2]],
  dropper: [[100, 48, 60, 0], [20, -6, 54, 2], [14, 96, 58, 1]],
  bag: [[10, 90, 62, 1], [96, 14, 58, 0], [-6, 8, 48, 2]],
  sneaker: [[0, 46, 56, 0], [86, 100, 62, 1], [92, 0, 56, 2]],
}
const GLOW_AT = { x: 50, y: 46 }

function glowPicto(kind: CoverKind): string {
  if (kind === 'can') return `<rect x="-10" y="-16" width="20" height="38" rx="5"/><rect x="-6" y="-21" width="12" height="5" rx="2.5"/><path d="M-10 0q5-4 10 0t10 0"/><circle cx="17" cy="-9" r="2.5"/><circle cx="-17" cy="8" r="1.8"/>`
  if (kind === 'vinyl') return `<circle r="22"/><circle r="14.5" stroke-dasharray="26 8"/><circle r="6"/><circle r=".6"/>`
  if (kind === 'festival') return `<path d="M-20 18 0-14 20 18z"/><path d="M-6 18 0 6l6 12z"/><path d="M0-14v-8l7 3-7 3"/><path d="M-23 18h46"/>`
  if (kind === 'dropper') return `<rect x="-19" y="-2" width="25" height="24" rx="7"/><rect x="-13" y="-9" width="13" height="7"/><rect x="-11" y="-22" width="9" height="13" rx="4.5"/><path d="M17-14c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z"/>`
  if (kind === 'bag') return `<path d="M-16-8h32l3 30h-38z"/><path d="M-7-8v-5a7 7 0 0 1 14 0v5"/><circle cy="9" r="5"/><path d="M-6-20q-2-3 0-6M0-21q-2-3 0-6M6-20q-2-3 0-6"/>`
  return `<path d="M-22 12v-16q0-5 5-5h7l6-5q12 4 19 14 7 3 7 8v4z"/><path d="M-23 18h46"/><path d="M1-9l-3 3.5M5-6l-3 3.5M9-3l-3 3.5"/>`
}

function glow(kind: CoverKind, [g, m, a]: Colors, label: string, uid: string): string {
  const cols = [m, a, mix(g, '#fff', 0.6)]
  const orbs = ORBS[kind]
  const under = (x: number, y: number, scrim = 0, sc = '#000') => {
    let c = rgb(g)
    for (const [ox, oy, r, ci] of orbs) {
      const al = 0.9 * Math.max(0, 1 - Math.hypot(x - ox, y - oy) / r)
      c = c.map((v, i) => v + (rgb(cols[ci])[i] - v) * al) as Rgb
    }
    if (scrim) c = c.map((v, i) => v + (rgb(sc)[i] - v) * scrim * Math.max(0, 1 - Math.hypot(x - GLOW_AT.x, y - GLOW_AT.y) / 30)) as Rgb
    return hex(c)
  }
  const pts: [number, number][] = []
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) pts.push([GLOW_AT.x + i * 10, GLOW_AT.y + j * 10])
  const worst = (c: string, scrim: number, sc: string) => Math.min(...pts.map(([x, y]) => contrast(c, under(x, y, scrim, sc))))
  let line = worst('#fff', 0, '#000') >= worst(INK, 0, '#000') ? '#fff' : INK
  let scrim = 0, scrimC = '#000'
  for (let s = 0; worst(line, scrim, scrimC) < 4.5 && s < 12; s++) {
    scrimC = line === '#fff' ? mix(m, INK, 0.6) : mix(g, '#fff', 0.85)
    scrim += 0.1
  }
  const wp: [number, number][] = [[10, 80], [20, 80], [30, 80], [40, 80], [10, 85], [30, 85], [40, 85]]
  const wm = (c: string) => Math.min(...wp.map(([x, y]) => contrast(c, under(x, y))))
  const word = wm('#fff') >= wm(INK) ? '#fff' : INK
  const defs = orbs.map(([, , , ci], i) => `<radialGradient id="${uid}${i}"><stop offset="0" stop-color="${cols[ci]}" stop-opacity=".9"/><stop offset="1" stop-color="${cols[ci]}" stop-opacity="0"/></radialGradient>`).join('')
  const circles = orbs.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${uid}${i})"/>`).join('')
  const sc = scrim ? `<radialGradient id="${uid}s"><stop offset="0" stop-color="${scrimC}" stop-opacity="${n1(scrim)}"/><stop offset="1" stop-color="${scrimC}" stop-opacity="0"/></radialGradient>` : ''
  const body = `<defs>${defs}${sc}</defs><rect width="100" height="100" fill="${g}"/>${circles}${scrim ? `<circle cx="${GLOW_AT.x}" cy="${GLOW_AT.y}" r="30" fill="url(#${uid}s)"/>` : ''}
    <g transform="translate(${GLOW_AT.x} ${GLOW_AT.y})" fill="none" stroke="${line}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${glowPicto(kind)}</g>
    <text x="10" y="84" ${FONT} font-weight="600" font-size="5.5" fill="${word}">${esc(label)}</text>`
  return frame(label, body)
}

type Prod = { sil: string; det: (g: string, m: string, a: string, l: string) => string; at: [number, number]; rot: number }
const PRODUCTS: Record<CoverKind, Prod> = {
  can: {
    at: [47, 44], rot: -6,
    sil: '<rect x="-13" y="-22" width="26" height="46" rx="7"/><rect x="-9" y="-25" width="18" height="6" rx="3"/>',
    det: (_g, m, a) => `<rect x="-13" y="-22" width="26" height="46" rx="7" fill="${m}"/><rect x="-13" y="-6" width="26" height="14" fill="${a}"/><rect x="-9" y="-25" width="18" height="6" rx="3" fill="${mix(m, '#fff', 0.55)}"/><circle cy="1" r="3.4" fill="#fff"/>`,
  },
  vinyl: {
    at: [47, 44], rot: 5,
    sil: '<circle r="25"/>',
    det: (g, m, a) => `<circle r="25" fill="${INK}"/><circle r="17" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.2"/><circle r="9" fill="${a}"/><circle r="2" fill="${g}"/><path d="M-17-9a19 19 0 0 1 9-9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>`,
  },
  festival: {
    at: [47, 46], rot: 4,
    sil: '<path d="M-26 22 0-22 26 22z"/><rect x="-.8" y="-34" width="1.6" height="14"/><path d="M.8-34 10-30 .8-26z"/>',
    det: (_g, m, a) => `<path d="M-26 22 0-22 26 22z" fill="${m}"/><path d="M0-22 9 22h-18z" fill="${a}"/><path d="M-6 22 0 8l6 14z" fill="${INK}"/><path d="M-.8-34h1.6v14h-1.6z" fill="${INK}"/><path d="M.8-34 10-30 .8-26z" fill="${a}"/>`,
  },
  dropper: {
    at: [47, 46], rot: -4,
    sil: '<rect x="-15" y="-4" width="30" height="30" rx="8"/><rect x="-8" y="-12" width="16" height="10"/><rect x="-5.5" y="-26" width="11" height="16" rx="5.5"/>',
    det: (_g, m, a) => `<rect x="-15" y="-4" width="30" height="30" rx="8" fill="${m}"/><rect x="-8" y="-12" width="16" height="10" fill="${mix(m, INK, 0.3)}"/><rect x="-5.5" y="-26" width="11" height="16" rx="5.5" fill="${a}"/><rect x="-9" y="6" width="18" height="12" rx="2.5" fill="#fff"/>`,
  },
  bag: {
    at: [47, 46], rot: 3,
    sil: '<path d="M-19-14h38l4 38q0 3-3 3h-40q-3 0-3-3z"/>',
    det: (_g, m, a) => `<path d="M-19-14h38l4 38q0 3-3 3h-40q-3 0-3-3z" fill="${m}"/><path d="M-19-14h38l.8 9h-39.6z" fill="${a}"/><circle cy="9" r="8" fill="#fff"/><path d="M0 14c-6-4-6-9-2.6-9 1.6 0 2.6 1.2 2.6 1.2S1 5 2.6 5C6 5 6 10 0 14z" fill="${m}"/>`,
  },
  sneaker: {
    at: [47, 46], rot: -5,
    sil: '<path d="M-27 12v-20q0-6 6-6h8l7-6q15 5 24 17 9 3 9 10v5z"/><rect x="-28" y="11" width="56" height="10" rx="5"/>',
    det: (_g, m, a) => `<path d="M-27 12v-20q0-6 6-6h8l7-6q15 5 24 17 9 3 9 10v5z" fill="${m}"/><rect x="-28" y="11" width="56" height="10" rx="5" fill="${a}"/><circle cx="-14" cy="2" r="5" fill="${a}"/><g stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M-3-12l5 5M2-9l5 5M7-6l5 5"/></g>`,
  },
}

function starburst(r: number): string {
  const p: string[] = []
  for (let i = 0; i < 24; i++) {
    const t = (i * Math.PI) / 12, rr = i % 2 ? r * 0.82 : r
    p.push(`${n1(Math.cos(t) * rr)} ${n1(Math.sin(t) * rr)}`)
  }
  return `<path d="M${p.join('L')}z"/>`
}

function sticker(kind: CoverKind, [g, m, a]: Colors, label: string, uid: string): string {
  const shadow = mix(g, '#000', 0.22)
  const dots = mix(g, m, 0.18)
  const P = PRODUCTS[kind]
  const [px, py] = P.at
  const ol = (silId: string, tf: string) => `<g transform="${tf}"><use href="#${silId}" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></g>`
  const sh = (silId: string, tf: string) => `<g transform="${tf}"><use href="#${silId}" fill="${shadow}" stroke="${shadow}" stroke-width="5" stroke-linejoin="round"/></g>`
  const place = (x: number, y: number, rot: number, dx = 0, dy = 0) => `translate(${n1(x + dx)} ${n1(y + dy)}) rotate(${rot})`
  const sticks = [
    { id: `${uid}b`, sil: starburst(11), x: 80, y: 24, r: 8 },
    { id: `${uid}h`, sil: '<path d="M0 8C-13-2-10-11-5-11-2-11 0-8.5 0-8.5S2-11 5-11C10-11 13-2 0 8z"/>', x: 86, y: 62, r: 10 },
    { id: `${uid}s`, sil: '<path d="M0-9Q1.4-1.4 9 0 1.4 1.4 0 9-1.4 1.4-9 0-1.4-1.4 0-9z"/>', x: 17, y: 25, r: 0 },
  ]
  const fills: Record<string, string> = {
    [`${uid}b`]: `${a}`, [`${uid}h`]: m, [`${uid}s`]: '#fff',
  }
  const word = esc(label.toUpperCase())
  const lw = Math.max(30, label.length * 3.7 + 9)
  const lab = fit(m, '#fff')
  const lf = fg(a)
  const defs = `<defs><pattern id="${uid}d" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".6" fill="${dots}"/></pattern><g id="${uid}p">${P.sil}</g>${sticks.map((s) => `<g id="${s.id}">${s.sil}</g>`).join('')}</defs>`
  const small = sticks.map((s) => `${sh(s.id, place(s.x, s.y, s.r, 1.6, 2.2))}${ol(s.id, place(s.x, s.y, s.r))}<g transform="${place(s.x, s.y, s.r)}"><use href="#${s.id}" fill="${fills[s.id]}"/></g>`).join('')
  const body = `${defs}<rect width="100" height="100" fill="${g}"/><rect width="100" height="100" fill="url(#${uid}d)"/>
    ${sh(`${uid}p`, place(px, py, P.rot, 1.6, 2.2))}${ol(`${uid}p`, place(px, py, P.rot))}<g transform="${place(px, py, P.rot)}">${P.det(g, m, a, '#fff')}</g>
    ${small}<text transform="${place(80, 24, 8)}" y="1.5" text-anchor="middle" ${FONT} font-weight="700" font-size="4.2" fill="${lf}">NOU</text>
    <g transform="rotate(-3 50 80)"><rect x="${n1(50 - lw / 2 + 1.6)}" y="${75.5 + 2.2}" width="${n1(lw)}" height="10" rx="1.5" fill="${shadow}"/><rect x="${n1(50 - lw / 2)}" y="75.5" width="${n1(lw)}" height="10" rx="1.5" fill="#fff"/><text x="50" y="82.3" text-anchor="middle" ${FONT} font-weight="700" font-size="5" letter-spacing=".1" fill="${lab}">${word}</text></g>`
  return frame(label, body)
}
