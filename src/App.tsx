import { Component, useEffect, useLayoutEffect } from 'react'
import type { ReactNode } from 'react'
import { OverlayHost } from '@ui-sdk/react/overlays'
import { Toast, ToastTitle } from '@ui-sdk/react/toast'
import { Bar } from './components/Bar.tsx'
import { View } from './View.tsx'
import { useLang } from './hooks.ts'
import { t } from './i18n.ts'
import { ROUTES, useRoute } from './router.ts'
import type { RouteId } from './router.ts'
import { HomePage } from './screens/Home.tsx'
import { Brief } from './screens/Brief.tsx'
import { StyleScreen } from './screens/Style.tsx'
import { Shortlist } from './screens/Shortlist.tsx'
import { Campaign } from './screens/Campaign.tsx'
import { Phone } from './screens/Phone.tsx'
import type { PhoneTab } from './screens/Phone.tsx'
import { InviteDialog } from './overlays/InviteDialog.tsx'
import { CreatorDrawer } from './overlays/CreatorDrawer.tsx'
import { store } from './store.ts'

const BRAND_SCREENS: Partial<Record<RouteId, () => React.JSX.Element>> = {
  home: HomePage,
  'brand/brief': Brief,
  'brand/style': StyleScreen,
  'brand/shortlist': Shortlist,
  'brand/campaign': Campaign,
}

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  reset = () => {
    try { Object.keys(localStorage).filter((k) => k.startsWith('roi-demo')).forEach((k) => localStorage.removeItem(k)) } catch {}
    location.reload()
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="card err-card" role="alert">
        <h2>{t('errTitle')}</h2>
        <button type="button" className="btn btn-ink" onClick={this.reset}>{t('errReset')}</button>
      </div>
    )
  }
}

const PHONE_TABS: Partial<Record<RouteId, PhoneTab>> = { 'creator/shortlist': 'shortlist', 'creator/gigs': 'gigs', 'creator/earnings': 'earnings' }

export function App() {
  const route = useRoute()
  const lang = useLang()
  const kind = ROUTES[route].kind
  useLayoutEffect(() => {
    document.body.className = `is-${kind}`
    document.documentElement.lang = lang
    document.title = t('docTitle')
  }, [kind, lang])
  useEffect(() => {
    const ac = new AbortController()
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && store.get().overlay) store.setOverlay(null) }, { signal: ac.signal })
    return () => ac.abort()
  }, [])

  const viewKey = kind === 'creator' ? 'creator' : route
  const Screen = BRAND_SCREENS[route]

  return (
    <>
      <Bar />
      <ErrorBoundary>
        <View key={viewKey}>
          {kind === 'creator' ? <Phone tab={PHONE_TABS[route] ?? 'feed'} /> : Screen ? <Screen /> : null}
        </View>
      </ErrorBoundary>
      <div id="modal-host"><InviteDialog /><CreatorDrawer /></div>
      <OverlayHost toast={{ children: () => <Toast id="toast"><ToastTitle /></Toast> }} />
    </>
  )
}
