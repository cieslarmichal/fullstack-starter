import type { VerifyEmailRequest } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const verifyEmail = (input: VerifyEmailRequest): Promise<null> =>
  apiRequest('/users/verify-email', { method: 'POST', body: input });
