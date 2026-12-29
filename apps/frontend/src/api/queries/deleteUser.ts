import { apiRequest } from '../apiRequest';

export const deleteUser = (): Promise<null> => apiRequest('/users/me', { method: 'DELETE' });
