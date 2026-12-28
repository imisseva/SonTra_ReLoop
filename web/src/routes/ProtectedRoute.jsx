import React, { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import axios from 'axios'
import { clearAuthSession } from '../lib/axios'
import { canAccessAdminRoute, getHomePathForStaff, getStoredStaffPermissions } from '../lib/staffPermissions'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

export function getHomePathForRole(role, staffPerms = undefined) {
  const normalized = (role || '').toLowerCase()
  if (normalized === 'system_admin') return '/admin/dashboard'
  if (normalized === 'staff') {
    const perms = staffPerms === undefined ? getStoredStaffPermissions() : staffPerms
    return getHomePathForStaff(perms, normalized)
  }
  if (normalized === 'vendor_admin' || normalized === 'vendor') {
    return '/vendor/dashboard'
  }
  if (normalized === 'guide') return '/guide/schedules'
  if (normalized === 'customer') return '/dashboard/home'
  return null
}

function decodeJwtPayload(token) {
  try {
    const parts = token?.split('.')
    if (!parts || parts.length !== 3) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}

export function getStoredSession() {
  if (typeof localStorage === 'undefined') {
    return { isAuthenticated: false, role: null, homePath: '/dashboard/home' }
  }
  try {
    const token = localStorage.getItem('access_token')
    const refreshToken = localStorage.getItem('refresh_token')
    const user = JSON.parse(localStorage.getItem('user_info') || 'null')
    const tokenPayload = decodeJwtPayload(token)
    const refreshPayload = decodeJwtPayload(refreshToken)
    const hasValidAccess = Boolean(
      token && tokenPayload && (!tokenPayload.exp || tokenPayload.exp * 1000 > Date.now())
    )
    const hasValidRefresh = Boolean(
      refreshToken && refreshPayload && (!refreshPayload.exp || refreshPayload.exp * 1000 > Date.now())
    )
    const role = user?.role || tokenPayload?.role || localStorage.getItem('user_role') || null
    const homePath = getHomePathForRole(role) || '/dashboard/home'
    return {
      isAuthenticated: hasValidAccess || hasValidRefresh,
      role,
      homePath,
    }
  } catch {
    return { isAuthenticated: false, role: null, homePath: '/dashboard/home' }
  }
}

export default function ProtectedRoute({ allowedRoles = [], redirectTo = '/login' }) {
  const location = useLocation()
  const [refreshStatus, setRefreshStatus] = useState('idle') // 'idle' | 'refreshing' | 'failed'
  const refreshingRef = useRef(false)
  const token = localStorage.getItem('access_token')
  const refreshToken = localStorage.getItem('refresh_token')
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user_info') || 'null')
    } catch {
      localStorage.removeItem('user_info')
      return null
    }
  })()
  const tokenPayload = decodeJwtPayload(token)
  const refreshPayload = decodeJwtPayload(refreshToken)
  const accessExpired = !token || !tokenPayload || Boolean(tokenPayload.exp && tokenPayload.exp * 1000 <= Date.now())
  const hasValidRefresh = Boolean(
    refreshToken && refreshPayload && (!refreshPayload.exp || refreshPayload.exp * 1000 > Date.now())
  )

  useEffect(() => {
    if (!accessExpired || !hasValidRefresh || refreshStatus !== 'idle' || refreshingRef.current) return undefined
    let active = true
    refreshingRef.current = true
    setRefreshStatus('refreshing')
    axios
      .post(`${API_BASE_URL}/accounts/token/refresh/`, { refresh: refreshToken })
      .then((res) => {
        if (!active) return
        const newAccess = res.data?.access
        if (!newAccess) throw new Error('Missing access token')
        localStorage.setItem('access_token', newAccess)
        setRefreshStatus('idle')
      })
      .catch(() => {
        if (!active) return
        void clearAuthSession()
        setRefreshStatus('failed')
      })
      .finally(() => {
        refreshingRef.current = false
      })
    return () => {
      active = false
      refreshingRef.current = false
    }
  }, [accessExpired, hasValidRefresh, refreshToken])

  const shouldClearExpired = accessExpired && (!hasValidRefresh || refreshStatus === 'failed')
  const role = user?.role || tokenPayload?.role
  const normalizedAllowed = allowedRoles.map((r) => r.toLowerCase())
  const hasUnauthorizedRole =
    !accessExpired &&
    normalizedAllowed.length > 0 &&
    (!role || !normalizedAllowed.includes(role.toLowerCase()))
  const fallbackHome = hasUnauthorizedRole ? getHomePathForRole(role) : null
  const shouldClearUnauthorized = hasUnauthorizedRole && !fallbackHome
  const staffPerms = role?.toLowerCase() === 'staff' ? getStoredStaffPermissions() : null
  const staffRouteBlocked =
    !accessExpired &&
    !hasUnauthorizedRole &&
    role?.toLowerCase() === 'staff' &&
    !canAccessAdminRoute(location.pathname, location.search, staffPerms, role)

  useEffect(() => {
    if (shouldClearExpired || shouldClearUnauthorized) {
      void clearAuthSession()
    }
  }, [shouldClearExpired, shouldClearUnauthorized])

  const loginRedirectTarget =
    redirectTo === '/login'
      ? `/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`
      : redirectTo

  if (accessExpired) {
    if (shouldClearExpired) {
      return <Navigate to={loginRedirectTarget} replace />
    }
    return (
      <div className="route-loading" role="status">
        Đang xác thực phiên đăng nhập…
      </div>
    )
  }

  if (hasUnauthorizedRole) {
    if (shouldClearUnauthorized) {
      return <Navigate to={loginRedirectTarget} replace />
    }
    return <Navigate to={fallbackHome} replace />
  }

  if (staffRouteBlocked) {
    return <Navigate to={getHomePathForStaff(staffPerms, role)} replace />
  }

  return <Outlet />
}
