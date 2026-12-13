import { QueryClient } from '@tanstack/react-query';

import {
  shouldRetryQuery,
  queryRetryDelay,
} from '../utils/query-retry';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,

      gcTime: 5 * 60 * 1000,

      retry: shouldRetryQuery,

      retryDelay: queryRetryDelay,

      refetchOnWindowFocus: true,

      refetchOnReconnect: true,

      refetchOnMount: true,

      networkMode: 'online',
    },

    mutations: {
      retry: false,

      networkMode: 'online',
    },
  },
});