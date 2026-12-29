import type { FastifyInstance } from 'fastify';

import type { LoggerService } from '../../src/common/logger/loggerService.ts';
import { LoggerServiceFactory } from '../../src/common/logger/loggerServiceFactory.ts';
import { type Config, createConfig } from '../../src/core/config.ts';
import type { EmailQueueService } from '../../src/core/emailQueueService.ts';
import { HttpServer } from '../../src/core/httpServer.ts';
import { DatabaseClient } from '../../src/infrastructure/database/databaseClient.ts';

let testServer: HttpServer | undefined;
let testDatabase: DatabaseClient | undefined;

export async function createTestContext(
  loggerService: LoggerService = LoggerServiceFactory.create({ logLevel: 'silent' }),
  configOverrides: Partial<Config> = {},
): Promise<{ server: FastifyInstance; databaseClient: DatabaseClient }> {
  const baseConfig = createConfig();
  // Port 0 picks a free port, so tests do not collide with a running app.
  const config = { ...baseConfig, ...configOverrides, server: { ...baseConfig.server, host: '127.0.0.1', port: 0 } };

  testDatabase = new DatabaseClient(config.database, loggerService);
  await testDatabase.testConnection();

  const mockEmailQueueService = {
    queueEmail: async (): Promise<void> => {},
    start: async (): Promise<void> => {},
    stop: async (): Promise<void> => {},
  } as unknown as EmailQueueService;

  testServer = new HttpServer(config, loggerService, testDatabase, mockEmailQueueService);
  await testServer.start();

  return {
    server: testServer.fastifyServer,
    databaseClient: testDatabase,
  };
}

export async function closeTestServer(): Promise<void> {
  if (testServer) {
    await testServer.stop();
    testServer = undefined;
  }

  if (testDatabase) {
    await testDatabase.close();
    testDatabase = undefined;
  }
}
