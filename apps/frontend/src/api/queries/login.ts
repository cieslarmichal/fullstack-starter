import type { LoginRequest, LoginResponse } from '@packages/contracts';

import { apiRequest } from '../apiRequest';
import { startSession } from '../session';

export const loginUser = async (input: LoginRequest): Promise<void> => {
  const { accessToken } = await apiRequest<LoginResponse>('/users/login', {
    method: 'POST',
    body: input,
    authenticated: false,
  });

  startSession(accessToken);
};
