import type { ChangePasswordRequest } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const changePassword = (input: ChangePasswordRequest): Promise<null> =>
  apiRequest('/users/me/change-password', { method: 'POST', body: input });
