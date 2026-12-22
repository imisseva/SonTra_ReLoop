import { hashKey, hydrate } from '@tanstack/react-query'
import { clear as idbClear, del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval'
import { CACHE_BUSTER } from './queryKeys'

const L1_PREFIX = 'sontra-rq-l1:'
const L2_PREFIX = 'sontra-rq-l2:'
const MAX_L1_SNAPSHOT_CHARS = 350_000
const MAX_CACHE_AGE_MS = 24 * 60 * 60_000

const getL1Key = (scope) => `${L1_PREFIX}${CACHE_BUSTER}:${scope}`
const getL2Key = (scope) => `${L2_PREFIX}${CACHE_BUSTER}:${scope}`

function getSessionStorage() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null
  } catch {
    return null
  }
}

function getLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

function isCustomStoreAdapter(store) {
  return Boolean(store && typeof store === 'object' && typeof store.get === 'function')
}

function createL2Adapter(idbStore) {
  if (isCustomStoreAdapter(idbStore)) {
    return {
      get: (key) => idbStore.get(key),
      set: (key, value) => idbStore.set(key, value),
      del: (key) => idbStore.del(key),
      clear: () => idbStore.clear(),
    }
  }

  if (typeof indexedDB !== 'undefined') {
    return {
      get: (key) => idbGet(key, idbStore),
      set: (key, value) => idbSet(key, value, idbStore),
      del: (key) => idbDel(key, idbStore),
      clear: () => idbClear(idbStore),
    }
  }

  const storage = getLocalStorage()
  if (storage && typeof storage.setItem === 'function') {
    return {
      async get(key) {
        if (typeof storage.getItem !== 'function') return undefined
        const raw = storage.getItem(key)
        return raw ? JSON.parse(raw) : undefined
      },
      async set(key, value) {
        storage.setItem(key, JSON.stringify(value))
      },
      async del(key) {
        if (typeof storage.removeItem === 'function') storage.removeItem(key)
      },
      async clear() {
        removeKeysByPrefix(storage, L2_PREFIX)
      },
    }
  }

  return null
}

function removeKeysByPrefix(storage, prefix) {
  if (
    !storage ||
    typeof storage.length !== 'number' ||
    typeof storage.key !== 'function' ||
    typeof storage.removeItem !== 'function'
  ) {
    return
  }
  try {
    const matches = []
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (key && key.startsWith(prefix)) matches.push(key)
    }
    for (const key of matches) {
      storage.removeItem(key)
    }
  } catch {
    // ignore storage access errors
  }
}

function filterScopedQueries(queries, scope) {
  if (!Array.isArray(queries)) return []
  return queries.filter(
    (q) =>
      q &&
      Array.isArray(q.queryKey) &&
      q.queryKey[0] === scope &&
      q.meta?.persist !== false &&
      q.state?.status === 'success'
  )
}

function serializeQueryForSnapshot(query) {
  return {
    queryKey: query.queryKey,
    queryHash: query.queryHash || hashKey(query.queryKey),
    meta: query.meta,
    state: {
      data: query.state.data,
      dataUpdateCount: query.state.dataUpdateCount || 1,
      dataUpdatedAt: query.state.dataUpdatedAt || Date.now(),
      error: null,
      errorUpdateCount: 0,
      errorUpdatedAt: 0,
      fetchFailureCount: 0,
      fetchFailureReason: null,
      fetchMeta: null,
      isInvalidated: Boolean(query.state.isInvalidated),
      status: 'success',
      fetchStatus: 'idle',
    },
  }
}

export function shouldDehydrateAppQuery(query) {
  return query?.state?.status === 'success' && query?.meta?.persist !== false
}

export function createAppPersister({ getScope, idbStore } = {}) {
  const resolveScope = () => (typeof getScope === 'function' ? getScope() : 'anon')

  return {
    async persistClient(persistedClient) {
      const scope = resolveScope()
      const adapter = createL2Adapter(idbStore)
      if (!adapter || !persistedClient || !scope) return

      try {
        const filteredQueries = filterScopedQueries(persistedClient.clientState?.queries, scope)
        const payload = {
          buster: persistedClient.buster || CACHE_BUSTER,
          timestamp: persistedClient.timestamp || Date.now(),
          clientState: {
            mutations: [],
            queries: filteredQueries,
          },
        }
        await adapter.set(getL2Key(scope), payload)
      } catch {
        // ignore quota or unavailable storage errors
      }
    },

    async restoreClient() {
      const scope = resolveScope()
      const adapter = createL2Adapter(idbStore)
      if (!adapter || !scope) return undefined

      try {
        const parsed = await adapter.get(getL2Key(scope))
        if (!parsed || parsed.buster !== CACHE_BUSTER) return undefined
        if (Date.now() - (parsed.timestamp || 0) > MAX_CACHE_AGE_MS) {
          await adapter.del(getL2Key(scope))
          return undefined
        }
        const filteredQueries = filterScopedQueries(parsed.clientState?.queries, scope)
        if (filteredQueries.length === 0) return undefined
        return {
          ...parsed,
          clientState: {
            mutations: [],
            queries: filteredQueries,
          },
        }
      } catch {
        return undefined
      }
    },

    async removeClient() {
      const scope = resolveScope()
      const adapter = createL2Adapter(idbStore)
      if (!scope) return
      try {
        await adapter?.del(getL2Key(scope))
      } catch {
        // ignore storage errors
      }
      const session = getSessionStorage()
      if (session && typeof session.removeItem === 'function') {
        try {
          session.removeItem(getL1Key(scope))
        } catch {
          // ignore storage errors
        }
      }
    },
  }
}

export function saveSyncSnapshot(queryClient, scope, storage = getSessionStorage()) {
  if (!queryClient || !scope || !storage || typeof storage.setItem !== 'function') return

  try {
    const candidates = queryClient
      .getQueryCache()
      .getAll()
      .filter((q) => shouldDehydrateAppQuery(q) && Array.isArray(q.queryKey) && q.queryKey[0] === scope)
      .sort((a, b) => (b.state.dataUpdatedAt || 0) - (a.state.dataUpdatedAt || 0))

    const key = getL1Key(scope)
    if (candidates.length === 0) {
      if (typeof storage.removeItem === 'function') storage.removeItem(key)
      return
    }

    const queries = []
    let serialized = ''
    for (const candidate of candidates) {
      queries.push(serializeQueryForSnapshot(candidate))
      const nextSerialized = JSON.stringify({
        buster: CACHE_BUSTER,
        scope,
        timestamp: Date.now(),
        queries,
      })
      if (nextSerialized.length > MAX_L1_SNAPSHOT_CHARS) {
        queries.pop()
        break
      }
      serialized = nextSerialized
    }

    if (serialized && queries.length > 0) {
      storage.setItem(key, serialized)
    }
  } catch {
    // ignore quota, circular JSON, or security errors
  }
}

export function hydrateSyncSnapshot(queryClient, scope, storage = getSessionStorage()) {
  if (!queryClient || !scope || !storage || typeof storage.getItem !== 'function') return false

  try {
    const raw = storage.getItem(getL1Key(scope))
    if (!raw) return false
    const parsed = JSON.parse(raw)
    if (!parsed || parsed.buster !== CACHE_BUSTER || parsed.scope !== scope) return false
    if (Date.now() - (parsed.timestamp || 0) > MAX_CACHE_AGE_MS) return false

    const validQueries = filterScopedQueries(parsed.queries, scope).map((q) => ({
      ...q,
      queryHash: q.queryHash || hashKey(q.queryKey),
    }))
    if (validQueries.length === 0) return false

    hydrate(queryClient, { queries: validQueries, mutations: [] })
    return true
  } catch {
    return false
  }
}

export async function clearAllPersistedCaches() {
  removeKeysByPrefix(getSessionStorage(), L1_PREFIX)
  removeKeysByPrefix(getLocalStorage(), L2_PREFIX)
  if (typeof indexedDB !== 'undefined') {
    try {
      await idbClear()
    } catch {
      // ignore IDB errors
    }
  }
}
