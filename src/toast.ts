import { toast as sdkToast } from '@ui-sdk/react/toast'

export const TOAST_MS = 2400
const ANNOUNCER_CLEAR_MS = TOAST_MS + 800
let clearTimer: ReturnType<typeof setTimeout> | undefined

export const toast = (text: string) => {
  sdkToast(text, { id: 'roi-toast', duration: TOAST_MS })
  clearTimeout(clearTimer)
  clearTimer = setTimeout(() => document.querySelectorAll('[data-ui-sdk-announcer]').forEach((el) => { el.textContent = '' }), ANNOUNCER_CLEAR_MS)
}
