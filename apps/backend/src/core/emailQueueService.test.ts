import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { Generator } from '../../tests/generator.ts';
import type { EmailTemplate } from '../common/emailService/emailTemplate.ts';
import { LoggerServiceFactory } from '../common/logger/loggerServiceFactory.ts';
import { DatabaseClient } from '../infrastructure/database/databaseClient.ts';

import { createConfig } from './config.ts';
import { EmailQueueService } from './emailQueueService.ts';

describe('EmailQueueService', () => {
  const config = createConfig();
  const loggerService = LoggerServiceFactory.create({ logLevel: 'silent' });
  const template: EmailTemplate = { name: 'verifyAccount', data: { verificationLink: 'http://localhost' } };
  const committed = Generator.email();
  let databaseClient: DatabaseClient;
  let emailQueueService: EmailQueueService;

  beforeAll(async () => {
    databaseClient = new DatabaseClient(config.database, loggerService);
    emailQueueService = new EmailQueueService({ sendEmail: async (): Promise<void> => {} }, loggerService, config);
    await emailQueueService.start();
  });

  afterAll(async () => {
    await emailQueueService.stop();
    // Leave nothing behind that a real worker could pick up and send.
    await databaseClient.db.execute(
      sql`DELETE FROM pgboss.job WHERE name = ${config.emailQueueName} AND data->>'recipient' = ${committed}`,
    );
    await databaseClient.close();
  });

  const countJobs = async (recipient: string): Promise<number> => {
    const { rows } = await databaseClient.db.execute(
      sql`SELECT 1 FROM pgboss.job WHERE data->>'recipient' = ${recipient}`,
    );

    return rows.length;
  };

  it('queues an email only when the surrounding transaction commits', async () => {
    const rolledBack = Generator.email();

    await databaseClient.transaction((tx) => emailQueueService.queueEmail(committed, template, tx));

    await expect(
      databaseClient.transaction(async (tx) => {
        await emailQueueService.queueEmail(rolledBack, template, tx);
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    expect(await countJobs(committed)).toBe(1);
    expect(await countJobs(rolledBack)).toBe(0);
  });
});
