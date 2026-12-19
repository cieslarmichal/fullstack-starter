import { describe, expect, it } from 'vitest';

import { sanitizeLogData } from './sanitizeLogData.ts';

describe('sanitizeLogData', () => {
  it('redacts secrets by key name, at any depth', () => {
    expect(
      sanitizeLogData({
        password: 'hunter2',
        refreshToken: 'abc',
        nested: { mfaSecret: 'xyz', items: [{ token: 'otp' }] },
        tokenCount: 3,
      }),
    ).toEqual({
      password: '[REDACTED]',
      refreshToken: '[REDACTED]',
      nested: { mfaSecret: '[REDACTED]', items: [{ token: '[REDACTED]' }] },
      tokenCount: 3,
    });
  });

  it('keeps other values intact', () => {
    const date = new Date();
    const error = new Error('boom');

    expect(sanitizeLogData({ email: 'jan@example.com', statusCode: 404, date, err: error })).toEqual({
      email: 'jan@example.com',
      statusCode: 404,
      date,
      err: error,
    });
  });
});
