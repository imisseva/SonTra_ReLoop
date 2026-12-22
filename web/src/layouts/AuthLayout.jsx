import React from 'react'
import { GoogleOAuthProvider } from '@react-oauth/google'
import '../styles/auth.css'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

export default function AuthLayout({ children }) {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <div className="auth-v2-shell">
        {children}
      </div>
    </GoogleOAuthProvider>
  )
}
