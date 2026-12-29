import type { UserDto } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const getMyUser = (): Promise<UserDto> => apiRequest('/users/me', { method: 'GET' });
