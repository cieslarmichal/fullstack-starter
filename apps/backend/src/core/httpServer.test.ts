import type { FastifyInstance } from 'fastify';
import { pino } from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { Generator } from '../../tests/generator.ts';
import { truncateTables } from '../../tests/helpers/dbCleanup.ts';
import { closeTestServer, createTestContext } from '../../tests/helpers/testServer.ts';
import { LoggerService } from '../common/logger/loggerService.ts';
import type { DatabaseClient } from '../infrastructure/database/databaseClient.ts';
import { UserRepositoryImpl } from '../modules/user/infrastructure/repositories/userRepositoryImpl.ts';

const warnLevel = 40;
const infoLevel = 30;

describe('HttpServer request logging', () => {
  const logs: Record<string, unknown>[] = [];
  let server: FastifyInstance;
  let databaseClient: DatabaseClient;

  beforeAll(async () => {
    const logger = new LoggerService(
      pino({ level: 'info' }, { write: (line: string) => logs.push(JSON.parse(line) as Record<string, unknown>) }),
    );

    ({ server, databaseClient } = await createTestContext(logger));
  });

  afterAll(async () => {
    await closeTestServer();
  });

  beforeEach(async () => {
    await truncateTables(databaseClient);
    logs.length = 0;
  });

  it('writes a single warn line with the event for a failed login', async () => {
    const email = Generator.email();

    const response = await server.inject({
      method: 'POST',
      url: '/users/login',
      payload: { email, password: Generator.password() },
    });

    expect(response.statusCode).toBe(401);
    expect(response.body).not.toContain('auth.login_failed');
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      level: warnLevel,
      msg: 'Request completed',
      event: 'auth.login_failed',
      method: 'POST',
      url: '/users/login',
      statusCode: 401,
      errorContext: { reason: 'Invalid credentials', email: email.toLowerCase() },
    });
  });

  it('writes a single info line with the event for a successful login', async () => {
    const payload = { email: Generator.email(), password: Generator.password() };
    const userRepository = new UserRepositoryImpl(databaseClient);

    await server.inject({ method: 'POST', url: '/users/register', payload });

    const user = await userRepository.findByEmail(payload.email.toLowerCase());
    if (!user) throw new Error('User not found');
    await userRepository.update(user.id, { isEmailVerified: true });
    logs.length = 0;

    const response = await server.inject({ method: 'POST', url: '/users/login', payload });

    expect(response.statusCode).toBe(200);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ level: infoLevel, event: 'auth.login_succeeded', userId: user.id });
  });
});
