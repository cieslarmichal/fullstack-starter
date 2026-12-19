// Stable names of security-relevant events, written to the `event` field of the request log line,
// so alerts in Grafana can filter on them, e.g. `| json | event="auth.login_failed"`.
export const securityEvents = {
  loginSucceeded: 'auth.login_succeeded',
  loginFailed: 'auth.login_failed',
  refreshTokenReuse: 'auth.refresh_token_reuse',
  accountDisabledAccess: 'auth.account_disabled_access',
  accessForbidden: 'access.forbidden',
  rateLimited: 'access.rate_limited',
} as const;

export type SecurityEvent = (typeof securityEvents)[keyof typeof securityEvents];
