import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Generator } from '../../tests/generator.ts';
import { truncateTables } from '../../tests/helpers/dbCleanup.ts';
import { LoggerServiceFactory } from '../common/logger/loggerServiceFactory.ts';
import { DatabaseClient } from '../infrastructure/database/databaseClient.ts';
import { oneTimeTokens, userSessions } from '../infrastructure/database/schema.ts';
import { OneTimeTokenRepositoryImpl } from '../modules/user/infrastructure/repositories/oneTimeTokenRepositoryImpl.ts';
import { UserRepositoryImpl } from '../modules/user/infrastructure/repositories/userRepositoryImpl.ts';
import { UserSessionRepositoryImpl } from '../modules/user/infrastructure/repositories/userSessionRepositoryImpl.ts';

import { createConfig } from './config.ts';
import { ExpiredAuthDataCleaner } from './expiredAuthDataCleaner.ts';

describe('ExpiredAuthDataCleaner', () => {
  const config = createConfig();
  const loggerService = LoggerServiceFactory.create({ logLevel: 'silent' });
  let databaseClient: DatabaseClient;

  beforeEach(async () => {
    databaseClient = new DatabaseClient(config.database, loggerService);
    await truncateTables(databaseClient);
  });

  afterEach(async () => {
    await databaseClient.close();
  });

  it('deletes only expired tokens and sessions', async () => {
    const tokens = new OneTimeTokenRepositoryImpl(databaseClient);
    const sessions = new UserSessionRepositoryImpl(databaseClient);
    const { id: userId } = await new UserRepositoryImpl(databaseClient).create(Generator.userData());
    const token = { userId, purpose: 'reset-password' } as const;

    await tokens.create({ ...token, tokenHash: 'expired', expiresAt: new Date(Date.now() - 1000) });
    await tokens.create({ ...token, tokenHash: 'valid', expiresAt: new Date(Date.now() + 60_000) });

    const lifetimeMs = config.token.refresh.expiresIn * 1000;
    await sessions.create({ userId, issuedAt: new Date(Date.now() - lifetimeMs - 1000) });
    const active = await sessions.create({ userId, issuedAt: new Date() });

    await new ExpiredAuthDataCleaner(tokens, sessions, loggerService, config).run();

    expect((await databaseClient.db.select().from(oneTimeTokens)).map((row) => row.tokenHash)).toEqual(['valid']);
    expect((await databaseClient.db.select().from(userSessions)).map((row) => row.id)).toEqual([active.id]);
  });
});
