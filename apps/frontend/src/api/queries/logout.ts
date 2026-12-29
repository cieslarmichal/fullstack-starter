import { apiRequest } from '../apiRequest';
import { endSession } from '../session';

export const logoutUser = async (): Promise<void> => {
  try {
    // The refresh token cookie identifies the session, an access token is not needed.
    await apiRequest('/users/logout', { method: 'POST', authenticated: false });
  } catch (error) {
    console.warn('Logout request failed, but continuing with local cleanup:', error);
  } finally {
    endSession();
  }
};
