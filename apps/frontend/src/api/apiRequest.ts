import type { RefreshTokenResponse } from '@packages/contracts';

import { config } from '../config';

import { ApiError, type ApiErrorContext } from './ApiError';
import { endSession, getAccessToken, startSession } from './session';
import { hasSessionHint } from './sessionHint';
import { getTokenExpiryMs } from './tokenExpiry';

interface ErrorResponse {
  name?: string;
  message?: string;
  context?: ApiErrorContext;
}

interface ApiRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
  params?: URLSearchParams;
  // Set to false for requests that must not carry or refresh the current session, e.g. login.
  authenticated?: boolean;
}

const EXPIRY_MARGIN_MS = 10_000;

const toApiError = async (response: Response): Promise<ApiError> => {
  const error = (await response.json().catch(() => null)) as ErrorResponse | null;

  return new ApiError(
    error?.name ?? 'UnknownError',
    error?.message ?? (response.statusText || 'Request failed'),
    response.status,
    error?.context,
  );
};

let refreshPromise: Promise<void> | null = null;

const refresh = async (): Promise<void> => {
  const response = await fetch(`${config.backendUrl}/users/refresh-token`, { method: 'POST', credentials: 'include' });

  if (!response.ok) {
    // Only forget the session when the backend rejected it, not on network failures or server errors.
    if (response.status === 401 || response.status === 403) {
      endSession();
    }

    throw await toApiError(response);
  }

  const { accessToken } = (await response.json()) as RefreshTokenResponse;

  startSession(accessToken);
};

// Single-flight: concurrent callers share one refresh request.
const refreshAccessToken = (): Promise<void> => {
  refreshPromise ??= refresh().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
};

const needsRefresh = (): boolean => {
  const token = getAccessToken();

  if (!token) {
    return hasSessionHint();
  }

  const expiresAt = getTokenExpiryMs(token);

  return expiresAt !== null && Date.now() >= expiresAt - EXPIRY_MARGIN_MS;
};

export const apiRequest = async <T>(endpoint: string, options: ApiRequestOptions): Promise<T> => {
  const { method, body, params, authenticated = true } = options;

  const url = `${config.backendUrl}${endpoint}${params?.size ? `?${params.toString()}` : ''}`;

  const send = (token: string | null): Promise<Response> => {
    const headers = new Headers();

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    if (body === undefined || body instanceof FormData) {
      return fetch(url, { method, headers, credentials: 'include', body: body ?? null });
    }

    headers.set('Content-Type', 'application/json');

    return fetch(url, { method, headers, credentials: 'include', body: JSON.stringify(body) });
  };

  if (authenticated && needsRefresh()) {
    // On failure send the request anyway: public endpoints work without a session, others answer with a 401.
    await refreshAccessToken().catch(() => undefined);
  }

  const token = authenticated ? getAccessToken() : null;
  let response = await send(token);

  if (response.status === 401 && token) {
    // Another request may have refreshed the token in the meantime.
    if (getAccessToken() === token) {
      await refreshAccessToken();
    }

    response = await send(getAccessToken());
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  return (response.status === 204 ? null : await response.json()) as T;
};
