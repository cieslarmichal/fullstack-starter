import type { SendResetPasswordEmailRequest } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const sendResetPasswordEmail = (input: SendResetPasswordEmailRequest): Promise<null> =>
  apiRequest('/users/send-reset-password-email', { method: 'POST', body: input });
