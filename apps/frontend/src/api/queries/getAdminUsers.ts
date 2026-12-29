import type { AdminUsersQuery, AdminUsersResponse } from '@packages/contracts';

import { apiRequest } from '../apiRequest';

export const getAdminUsers = ({ page, pageSize, email }: AdminUsersQuery): Promise<AdminUsersResponse> => {
  const params = new URLSearchParams();

  if (page !== undefined) params.set('page', String(page));
  if (pageSize !== undefined) params.set('pageSize', String(pageSize));
  if (email) params.set('email', email);

  return apiRequest('/admin/users', { method: 'GET', params });
};
