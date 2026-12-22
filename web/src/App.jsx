import React from 'react'
import { BrowserRouter as Router } from 'react-router-dom'
import ErrorBoundary from './components/common/ErrorBoundary'
import { AppQueryProvider } from './lib/queryClient'
import AppRoutes from './routes/AppRoutes'

export default function App({ allowSyncHydrate = true }) {
  return (
    <ErrorBoundary>
      <AppQueryProvider allowSyncHydrate={allowSyncHydrate}>
        <Router>
          <AppRoutes />
        </Router>
      </AppQueryProvider>
    </ErrorBoundary>
  )
}
