import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { initAnalytics } from './utils/analytics'
import './index.css'

initAnalytics()

const rootEl = document.getElementById('root')
const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/'
const prerenderedPath = rootEl?.dataset?.prerenderedPath
const hasPrerenderedHtml =
  Boolean(rootEl) &&
  prerenderedPath === normalizedPath &&
  rootEl.innerHTML.trim().length > 0 &&
  rootEl.innerHTML.trim() !== '<!--app-html-->'

const appTree = (
  <React.StrictMode>
    <App allowSyncHydrate={!hasPrerenderedHtml} />
  </React.StrictMode>
)

if (hasPrerenderedHtml) {
  ReactDOM.hydrateRoot(rootEl, appTree)
} else {
  ReactDOM.createRoot(rootEl).render(appTree)
}
