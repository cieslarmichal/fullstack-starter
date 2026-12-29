import { errorReasons, type LoginResponse, type UserDto } from '@packages/contracts';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { Generator } from '../../../../tests/generator.ts';
import { truncateTables } from '../../../../tests/helpers/dbCleanup.ts';
import { closeTestServer, createTestContext } from '../../../../tests/helpers/testServer.ts';
import { CryptoService } from '../../../common/crypto/cryptoService.ts';
import { IdService } from '../../../common/id/idService.ts';
import { createConfig } from '../../../core/config.ts';
import type { DatabaseClient } from '../../../infrastructure/database/databaseClient.ts';
import { users } from '../../../infrastructure/database/schema.ts';
import { OneTimeTokenRepositoryImpl } from '../infrastructure/repositories/oneTimeTokenRepositoryImpl.ts';

describe('auth edge cases', () => {
  const { cookie } = createConfig();
  const cookieDomain = '.example.com';
  let server: FastifyInstance;
  let databaseClient: DatabaseClient;

  beforeAll(async () => {
    ({ server, databaseClient } = await createTestContext(undefined, {
      cookie: { ...cookie, refreshToken: { ...cookie.refreshToken, domain: cookieDomain } },
    }));
  });

  afterAll(async () => {
    await closeTestServer();
  });

  beforeEach(async () => {
    await truncateTables(databaseClient);
  });

  const register = async (): Promise<{ id: string; email: string; password: string }> => {
    const payload = { email: Generator.email(), password: Generator.password() };
    const response = await server.inject({ method: 'POST', url: '/users/register', payload });

    return { ...payload, id: response.json<UserDto>().id };
  };

  const login = async (): Promise<{ id: string; password: string; headers: { authorization: string } }> => {
    const { id, email, password } = await register();
    await databaseClient.db.update(users).set({ isEmailVerified: true }).where(eq(users.id, id));

    const response = await server.inject({ method: 'POST', url: '/users/login', payload: { email, password } });

    return { id, password, headers: { authorization: `Bearer ${response.json<LoginResponse>().accessToken}` } };
  };

  it('answers concurrent registrations of the same email with 409', async () => {
    const payload = { email: Generator.email(), password: Generator.password() };

    const responses = await Promise.all(
      [1, 2, 3].map(() => server.inject({ method: 'POST', url: '/users/register', payload })),
    );

    expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 409, 409]);
  });

  it('accepts a reset token only once when it is used concurrently', async () => {
    const { id } = await register();
    const token = IdService.generateNanoid();

    await new OneTimeTokenRepositoryImpl(databaseClient).create({
      userId: id,
      tokenHash: CryptoService.hashData(token),
      purpose: 'reset-password',
      expiresAt: new Date(Date.now() + 60_000),
    });

    const responses = await Promise.all(
      [1, 2].map(() =>
        server.inject({
          method: 'POST',
          url: '/users/change-password-by-token',
          payload: { token, newPassword: Generator.password() },
        }),
      ),
    );

    expect(responses.map((response) => response.statusCode).sort()).toEqual([204, 400]);
  });

  it('tells a user with valid credentials that the email is not verified', async () => {
    const { email, password } = await register();

    const response = await server.inject({ method: 'POST', url: '/users/login', payload: { email, password } });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ context: { reason: errorReasons.emailNotVerified } });
  });

  it('does not answer a wrong current password with 401', async () => {
    const { headers } = await login();

    const response = await server.inject({
      method: 'POST',
      url: '/users/me/change-password',
      headers,
      payload: { currentPassword: Generator.password(), newPassword: Generator.password() },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ context: { reason: errorReasons.currentPasswordIncorrect } });
  });

  it('applies a role change to already issued access tokens', async () => {
    const { id, headers } = await login();
    const listUsers = async (): Promise<number> =>
      (await server.inject({ method: 'GET', url: '/admin/users', headers })).statusCode;

    expect(await listUsers()).toBe(403);

    await databaseClient.db.update(users).set({ role: 'admin' }).where(eq(users.id, id));

    expect(await listUsers()).toBe(200);
  });

  it('clears the refresh cookie with its domain when the account is deleted or disabled', async () => {
    const { headers } = await login();
    const expectedCookie = expect.objectContaining({
      name: cookie.refreshToken.name,
      value: '',
      domain: cookieDomain,
    }) as unknown;

    const deleted = await server.inject({ method: 'DELETE', url: '/users/me', headers });
    const disabled = await server.inject({ method: 'GET', url: '/users/me', headers });

    expect(deleted.statusCode).toBe(204);
    expect(deleted.cookies).toContainEqual(expectedCookie);
    expect(disabled.statusCode).toBe(403);
    expect(disabled.cookies).toContainEqual(expectedCookie);
  });

  it('answers a file that is not an image with 400 and an oversized one with 413', async () => {
    const { headers } = await login();
    const upload = async (content: Buffer): Promise<number> => {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array(content)], { type: 'image/png' }), 'image.png');
      const request = new Request('http://localhost', { method: 'POST', body: form });

      const response = await server.inject({
        method: 'POST',
        url: '/images',
        headers: { ...headers, 'content-type': request.headers.get('content-type') ?? '' },
        payload: Buffer.from(await request.arrayBuffer()),
      });

      return response.statusCode;
    };

    expect(await upload(Buffer.from('not an image'))).toBe(400);
    expect(await upload(Buffer.alloc(createConfig().image.maxFileSizeBytes + 1))).toBe(413);
  });
});
