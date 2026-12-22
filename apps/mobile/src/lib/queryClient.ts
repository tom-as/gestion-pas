import { MutationCache, QueryClient } from '@tanstack/react-query';

export const queryClient: QueryClient = new QueryClient({
  // Un cambio en un registro se ve en todas las pantallas que lo mencionan
  mutationCache: new MutationCache({ onSuccess: () => { void queryClient.invalidateQueries(); } }),
  defaultOptions: {
    queries: {
      retry: 1,
      // 5 min de stale time — los datos persisten en disco entre sesiones
      staleTime: 5 * 60 * 1000,
      // Si no hay red, usar cache aunque esté "stale"
      networkMode: 'offlineFirst',
    },
    mutations: {
      // Las mutations también se encolan offline
      networkMode: 'offlineFirst',
    },
  },
});
