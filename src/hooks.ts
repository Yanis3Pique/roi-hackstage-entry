import { useSyncExternalStore } from 'react'
import { getLang, subscribeLang } from './i18n.ts'
import type { Lang } from './i18n.ts'
import { store } from './store.ts'
import type { State } from './store.ts'

export const useLang = (): Lang => useSyncExternalStore(subscribeLang, getLang)
export const useStore = <T,>(select: (s: State) => T): T => useSyncExternalStore(store.subscribe, () => select(store.get()))

import { getArt, getFont, getPalette, getText, subscribePrefs } from './prefs.ts'
export const useFont = () => useSyncExternalStore(subscribePrefs, getFont)
export const useText = () => useSyncExternalStore(subscribePrefs, getText)
export const useArt = () => useSyncExternalStore(subscribePrefs, getArt)
export const usePalette = () => useSyncExternalStore(subscribePrefs, getPalette)
