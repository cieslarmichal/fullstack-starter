import type { UserDto } from '@packages/contracts';
import { useQuery } from '@tanstack/react-query';

import { currentUserQuery } from './currentUser';

interface Auth {
  user: UserDto | null;
  isLoading: boolean;
}

export function useAuth(): Auth {
  const { data, isPending } = useQuery(currentUserQuery);

  return { user: data ?? null, isLoading: isPending };
}
