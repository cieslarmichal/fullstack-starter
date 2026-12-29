import type { ValidateOneTimeTokenRequest, ValidateOneTimeTokenResponse } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const validateOneTimeToken = (input: ValidateOneTimeTokenRequest): Promise<ValidateOneTimeTokenResponse> =>
  apiRequest('/users/validate-one-time-token', { method: 'POST', body: input });
