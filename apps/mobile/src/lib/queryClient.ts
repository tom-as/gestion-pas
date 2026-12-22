import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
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
