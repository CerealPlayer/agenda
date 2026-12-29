import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import type { Persister } from "@tanstack/react-query-persist-client";

export const QUERY_CACHE_STORAGE_KEY = "personal-diary-pwa-query-cache-v1";
export const QUERY_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: QUERY_CACHE_MAX_AGE_MS,
        retry: 1,
        refetchOnWindowFocus: true,
        networkMode: "offlineFirst",
      },
      mutations: {
        networkMode: "online",
      },
    },
  });
}

export function createAppPersister(): Persister | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return createSyncStoragePersister({
    storage: window.localStorage,
    key: QUERY_CACHE_STORAGE_KEY,
    throttleTime: 1000,
  });
}

export function clearPersistedQueryCache(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(QUERY_CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}
