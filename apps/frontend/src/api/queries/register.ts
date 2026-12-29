import type { RegisterRequest, UserDto } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const registerUser = (input: RegisterRequest): Promise<UserDto> =>
  apiRequest('/users/register', { method: 'POST', body: input });
