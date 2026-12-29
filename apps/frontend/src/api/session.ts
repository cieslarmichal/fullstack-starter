import { clearSessionHint, setSessionHint } from './sessionHint';

// The access token lives only in memory; the refresh token is an HTTP-only cookie JavaScript cannot see.
let accessToken: string | null = null;
let onSessionLost: () => void = () => {};

export const getAccessToken = (): string | null => accessToken;

export const startSession = (newAccessToken: string): void => {
  accessToken = newAccessToken;
  setSessionHint();
};

export const endSession = (): void => {
  accessToken = null;
  clearSessionHint();
  onSessionLost();
};

export const setSessionLostHandler = (handler: () => void): void => {
  onSessionLost = handler;
};
