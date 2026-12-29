import type { ResendVerificationRequest } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const resendVerification = (input: ResendVerificationRequest): Promise<null> =>
  apiRequest('/users/resend-verification', { method: 'POST', body: input });
