import '@ui-sdk/core/layer.css'
import './styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { setLang, getLang } from './i18n.ts'
import { initPrefs } from './prefs.ts'

setLang(getLang())
initPrefs()
createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>)
