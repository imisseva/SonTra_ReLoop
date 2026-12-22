import axios from 'axios'
import { appQueryClient, resetAppQueryCache } from './queryClient'
import { getInvalidationDomainsForMutation, invalidateQueryDomains } from './queryInvalidation'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

const inflightGets = new Map()
const responseCache = new Map()
const DEFAULT_CACHE_MAX_AGE_MS = 60000
const MAX_CACHE_ENTRIES = 80
const originalApiGet = api.get.bind(api)

function getStorage() {
  return typeof localStorage !== 'undefined' ? localStorage : null
}

function buildCacheKey(url, config = {}) {
  const token = getStorage()?.getItem('access_token') || ''
  const scope = token ? token.slice(-16) : 'anon'
  return JSON.stringify([scope, url, config?.params || null])
}

export function peekApiCache(url, config = {}, maxAgeMs = DEFAULT_CACHE_MAX_AGE_MS) {
  if (config?.skipCache) return null
  try {
    const key = buildCacheKey(url, config)
    const entry = responseCache.get(key)
    if (!entry) return null
    if (Date.now() - entry.ts > maxAgeMs) {
      responseCache.delete(key)
      return null
    }
    return entry.data
  } catch {
    return null
  }
}

export function clearApiCache(urlPrefix = '') {
  if (!urlPrefix) {
    responseCache.clear()
    return
  }
  for (const key of responseCache.keys()) {
    if (key.includes(urlPrefix)) {
      responseCache.delete(key)
    }
  }
}

api.get = (url, config = {}) => {
  const storeInCache = (response) => {
    if (!config?.skipCache && response && response.status >= 200 && response.status < 300) {
      try {
        const key = buildCacheKey(url, config)
        if (responseCache.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = responseCache.keys().next().value
          if (oldestKey) responseCache.delete(oldestKey)
        }
        responseCache.set(key, { data: response.data, ts: Date.now() })
      } catch {
        // ignore unserializable params
      }
    }
    return response
  }

  if (config?.signal || config?.skipDedup) {
    return originalApiGet(url, config).then(storeInCache)
  }
  let key
  try {
    key = buildCacheKey(url, config)
  } catch {
    return originalApiGet(url, config).then(storeInCache)
  }
  const pending = inflightGets.get(key)
  if (pending) return pending
  const request = originalApiGet(url, config)
    .then(storeInCache)
    .finally(() => {
      inflightGets.delete(key)
    })
  inflightGets.set(key, request)
  return request
}

// Request Interceptor: Attach JWT Token if present
api.interceptors.request.use(
  (config) => {
    const token = getStorage()?.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response Interceptor: Refresh expired access token on 401 or clear session
let refreshPromise = null

const SKIP_REFRESH_PATHS = [
  '/accounts/login/',
  '/accounts/register/',
  '/accounts/google/',
  '/accounts/facebook/',
  '/accounts/token/refresh/',
]

export function clearAuthSession() {
  clearApiCache()
  const storage = getStorage()
  if (storage && typeof storage.removeItem === 'function') {
    storage.removeItem('access_token')
    storage.removeItem('refresh_token')
    storage.removeItem('user_info')
    storage.removeItem('user_role')
    storage.removeItem('user_name')
    storage.removeItem('user_eco_stats')
  }
  return resetAppQueryCache()
}

api.interceptors.response.use(
  (response) => {
    const method = String(response?.config?.method || 'get').toLowerCase()
    if (method !== 'get' && method !== 'head' && method !== 'options') {
      clearApiCache()
      const domains = getInvalidationDomainsForMutation(method, response?.config?.url || '')
      if (domains.length > 0) {
        void invalidateQueryDomains(appQueryClient, domains)
      }
    }
    return response
  },
  async (error) => {
    const originalRequest = error.config
    const statusCode = error.response?.status
    const requestUrl = originalRequest?.url || ''
    const shouldSkipRefresh = SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path))

    if (statusCode === 401 && originalRequest && !originalRequest._retry && !shouldSkipRefresh) {
      const refreshToken = getStorage()?.getItem('refresh_token')
      if (!refreshToken) {
        clearAuthSession()
        return Promise.reject(error)
      }

      originalRequest._retry = true
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE_URL}/accounts/token/refresh/`, { refresh: refreshToken })
            .then((res) => {
              const newAccessToken = res.data?.access
              if (!newAccessToken) {
                throw new Error('Missing access token from refresh response')
              }
              getStorage()?.setItem('access_token', newAccessToken)
              return newAccessToken
            })
            .finally(() => {
              refreshPromise = null
            })
        }

        const newAccessToken = await refreshPromise
        originalRequest.headers = originalRequest.headers || {}
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
        return api(originalRequest)
      } catch (refreshError) {
        clearAuthSession()
        return Promise.reject(refreshError)
      }
    }

    if (statusCode === 401) {
      clearAuthSession()
    }
    return Promise.reject(error)
  }
)

export default api
