import { MutationCache, QueryClient } from '@tanstack/react-query';

export const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({ onSuccess: () => { void queryClient.invalidateQueries(); } }),
  defaultOptions: {
    queries: {
      retry: 1,
      // 5 minutos
      staleTime: 5 * 60 * 1000,
      // sin internet muestra lo guardado
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});
