import type { ChangePasswordByTokenRequest } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const changePasswordByToken = (input: ChangePasswordByTokenRequest): Promise<null> =>
  apiRequest('/users/change-password-by-token', { method: 'POST', body: input });
