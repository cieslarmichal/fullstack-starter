import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './ApiError';

const maxRetries = 2;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // A 4xx fails the same way every time, only network and server errors are worth another attempt.
      retry: (failureCount, error) =>
        failureCount < maxRetries && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});
