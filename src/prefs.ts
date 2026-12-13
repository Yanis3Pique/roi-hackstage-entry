import { COVER_STYLES } from './art/covers.ts'
import type { CoverStyle } from './art/covers.ts'

export const FONTS: ReadonlyArray<readonly [string, string, string]> = [
  ['zumzet', 'Zumzet', '"Zumzet", "Geist", sans-serif'],
  ['geist', 'Geist', '"Geist", sans-serif'],
  ['bricolage', 'Bricolage', '"Bricolage Grotesque", sans-serif'],
  ['jakarta', 'Jakarta', '"Plus Jakarta Sans", sans-serif'],
  ['instrument', 'Instrument', '"Instrument Sans", sans-serif'],
]
export const TEXTS: ReadonlyArray<readonly [string, string, string]> = [
  ['geist', 'Geist', '"Geist", sans-serif'],
  ['instrument', 'Instrument Sans', '"Instrument Sans", sans-serif'],
  ['jakarta', 'Plus Jakarta Sans', '"Plus Jakarta Sans", sans-serif'],
  ['manrope', 'Manrope', '"Manrope", sans-serif'],
  ['onest', 'Onest', '"Onest", sans-serif'],
]

export type PaletteId = 'nectar' | 'sunset' | 'coral' | 'citrus' | 'espresso'
export interface PaletteSpec {
  id: PaletteId
  ro: string
  en: string
  stops: readonly [string, string, string, string]
}
export const PALETTES: ReadonlyArray<PaletteSpec> = [
  { id: 'nectar', ro: 'Miere', en: 'Honey Nectar', stops: ['#d9480f', '#f97316', '#f59e0b', '#facc15'] },
  { id: 'coral', ro: 'Corai', en: 'Coral Print', stops: ['#be123c', '#e11d48', '#fb7185', '#fb923c'] },
  { id: 'citrus', ro: 'Citric', en: 'Citrus Grove', stops: ['#15803d', '#22c55e', '#a3e635', '#facc15'] },
  { id: 'espresso', ro: 'Chihlimbar', en: 'Terracotta', stops: ['#7c2d12', '#c2410c', '#ea580c', '#fbbf24'] },
  { id: 'sunset', ro: 'Apus', en: 'Sunset', stops: ['#ab46dd', '#f31a7c', '#f8712b', '#eaab26'] },
]

const FONT_KEY = 'roi.font'
const TEXT_KEY = 'roi.text'
const ART_KEY = 'roi.art'
const PALETTE_KEY = 'roi.palette'
const DEFAULT_ART: CoverStyle = 'sticker'
const DEFAULT_PALETTE: PaletteId = 'nectar'

const listeners = new Set<() => void>()
export const subscribePrefs = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
const emit = () => listeners.forEach((fn) => fn())

let font = 'zumzet'
let text = 'geist'
let art: CoverStyle = DEFAULT_ART
let palette: PaletteId = DEFAULT_PALETTE
export const getFont = () => font
export const getText = () => text
export const getArt = () => art
export const getPalette = () => palette

export function setFont(id: string | null) {
  font = FONTS.some(([f]) => f === id) ? (id as string) : 'zumzet'
  if (font === 'zumzet') delete document.documentElement.dataset.font
  else document.documentElement.dataset.font = font
  try { localStorage.setItem(FONT_KEY, font) } catch {}
  emit()
}

export function setText(id: string | null) {
  text = TEXTS.some(([f]) => f === id) ? (id as string) : 'geist'
  if (text === 'geist') delete document.documentElement.dataset.text
  else document.documentElement.dataset.text = text
  try { localStorage.setItem(TEXT_KEY, text) } catch {}
  emit()
}

export function setArt(id: string | null) {
  art = COVER_STYLES.some((s) => s.id === id) ? (id as CoverStyle) : DEFAULT_ART
  document.documentElement.dataset.art = art
  try { localStorage.setItem(ART_KEY, art) } catch {}
  emit()
}

export function setPalette(id: string | null) {
  palette = PALETTES.some((p) => p.id === id) ? (id as PaletteId) : DEFAULT_PALETTE
  if (palette === DEFAULT_PALETTE) delete document.documentElement.dataset.palette
  else document.documentElement.dataset.palette = palette
  try { localStorage.setItem(PALETTE_KEY, palette) } catch {}
  emit()
}

export function initPrefs() {
  const q = new URLSearchParams(location.search)
  let storedFont: string | null = null, storedText: string | null = null, storedArt: string | null = null, storedPalette: string | null = null
  try {
    storedFont = localStorage.getItem(FONT_KEY)
    storedText = localStorage.getItem(TEXT_KEY)
    storedArt = localStorage.getItem(ART_KEY)
    storedPalette = localStorage.getItem(PALETTE_KEY)
  } catch {}
  const askedFont = q.get('font'), askedText = q.get('text'), askedArt = q.get('art'), askedPalette = q.get('palette')
  setFont(FONTS.some(([f]) => f === askedFont) ? askedFont : storedFont)
  setText(TEXTS.some(([f]) => f === askedText) ? askedText : storedText)
  setArt(COVER_STYLES.some((s) => s.id === askedArt) ? askedArt : storedArt)
  setPalette(PALETTES.some((p) => p.id === askedPalette) ? askedPalette : storedPalette)
}
