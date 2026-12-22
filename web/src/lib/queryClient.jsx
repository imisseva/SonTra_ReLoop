import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { QueryClient, notifyManager, useQuery } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { CACHE_BUSTER, resolveAuthScope } from './queryKeys'
import {
  clearAllPersistedCaches,
  createAppPersister,
  hydrateSyncSnapshot,
  saveSyncSnapshot,
  shouldDehydrateAppQuery,
} from './queryPersister'
import { invalidateForRealtimeEvent } from './queryInvalidation'
import { realtimeBus } from './realtimeBus'

const L1_SNAPSHOT_THROTTLE_MS = 250
const MAX_CACHE_AGE_MS = 24 * 60 * 60_000

// Flush observer updates in the current microtask turn so React 18 batching
// and react-test-renderer `await act(...)` observe resolved queries deterministically.
if (typeof queueMicrotask === 'function') {
  notifyManager.setScheduler(queueMicrotask)
}

export const AppQueryClientContext = createContext(null)

let pendingSnapshotTimer = null

function cancelPendingSnapshot() {
  if (pendingSnapshotTimer !== null) {
    clearTimeout(pendingSnapshotTimer)
    pendingSnapshotTimer = null
  }
}

export const appQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: MAX_CACHE_AGE_MS,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
})

function createFallbackQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  })
}

export function AppQueryProvider({
  children,
  client = appQueryClient,
  allowSyncHydrate = true,
}) {
  const didSyncHydrateRef = useRef(false)
  if (
    allowSyncHydrate &&
    !didSyncHydrateRef.current &&
    (typeof window !== 'undefined' || typeof sessionStorage !== 'undefined')
  ) {
    didSyncHydrateRef.current = true
    hydrateSyncSnapshot(client, resolveAuthScope())
  }

  const persistOptions = useMemo(() => {
    const persister = createAppPersister({ getScope: resolveAuthScope })
    return {
      persister,
      buster: CACHE_BUSTER,
      maxAge: MAX_CACHE_AGE_MS,
      dehydrateOptions: {
        shouldDehydrateQuery: shouldDehydrateAppQuery,
      },
    }
  }, [])

  useEffect(() => {
    const unsubscribeRealtime = realtimeBus.subscribe((event) => {
      if (event?.type) {
        void invalidateForRealtimeEvent(client, event.type)
      }
    })

    const unsubscribeCache = client.getQueryCache().subscribe((event) => {
      const shouldSnapshot =
        event?.type === 'removed' ||
        (event?.type === 'updated' &&
          (event?.action?.type === 'success' || event?.action?.type === 'invalidate'))
      if (!shouldSnapshot || pendingSnapshotTimer !== null) return

      pendingSnapshotTimer = setTimeout(() => {
        pendingSnapshotTimer = null
        saveSyncSnapshot(client, resolveAuthScope())
      }, L1_SNAPSHOT_THROTTLE_MS)
    })

    return () => {
      cancelPendingSnapshot()
      unsubscribeRealtime()
      unsubscribeCache()
    }
  }, [client])

  return (
    <AppQueryClientContext.Provider value={client}>
      <PersistQueryClientProvider client={client} persistOptions={persistOptions}>
        {children}
      </PersistQueryClientProvider>
    </AppQueryClientContext.Provider>
  )
}

export function useAppQuery(options) {
  const contextClient = useContext(AppQueryClientContext)
  const fallbackClientRef = useRef(null)
  if (!contextClient && !fallbackClientRef.current) {
    fallbackClientRef.current = createFallbackQueryClient()
  }
  const activeClient = contextClient || fallbackClientRef.current
  useEffect(() => {
    if (contextClient) return undefined
    const client = fallbackClientRef.current
    return () => {
      client?.clear()
    }
  }, [contextClient])
  return useQuery(
    contextClient ? options : { ...options, gcTime: 0 },
    activeClient
  )
}

export function useSyncedQueryState(options, initialValue) {
  const queryResult = useAppQuery(options)
  const [state, setState] = useState(() =>
    queryResult.data !== undefined
      ? queryResult.data
      : typeof initialValue === 'function'
        ? initialValue()
        : initialValue
  )

  useEffect(() => {
    if (queryResult.data !== undefined) {
      setState(queryResult.data)
    }
  }, [queryResult.data, queryResult.dataUpdatedAt])

  return [state, setState, queryResult]
}

export async function resetAppQueryCache() {
  void appQueryClient.cancelQueries()
  appQueryClient.clear()
  cancelPendingSnapshot()
  await clearAllPersistedCaches()
}
