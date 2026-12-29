import { queryOptions } from '@tanstack/react-query';

import { ApiError } from '../api/ApiError';
import { getMyUser } from '../api/queries/getMyUser';
import { queryClient } from '../api/queryClient';
import { getAccessToken, setSessionLostHandler } from '../api/session';
import { hasSessionHint } from '../api/sessionHint';

// The signed-in user, or null when nobody is signed in.
export const currentUserQuery = queryOptions({
  queryKey: ['currentUser'],
  queryFn: async () => {
    if (!getAccessToken() && !hasSessionHint()) {
      return null;
    }

    try {
      return await getMyUser();
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        return null;
      }

      throw error;
    }
  },
  staleTime: Infinity,
});

// Drops everything cached for the previous user as soon as the session ends, whatever ended it.
setSessionLostHandler(() => {
  queryClient.setQueryData(currentUserQuery.queryKey, null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== currentUserQuery.queryKey[0] });
});
