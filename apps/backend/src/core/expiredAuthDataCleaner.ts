import type { LoggerService } from '../common/logger/loggerService.ts';
import type { OneTimeTokenRepository } from '../modules/user/domain/repositories/oneTimeTokenRepository.ts';
import type { UserSessionRepository } from '../modules/user/domain/repositories/userSessionRepository.ts';

import type { Config } from './config.ts';

const cleanupIntervalMs = 60 * 60 * 1000;

// Deletes one-time tokens and sessions that can no longer be used. The deletes are idempotent,
// so it is safe for every running instance to do this on its own.
export class ExpiredAuthDataCleaner {
  private readonly oneTimeTokenRepository: OneTimeTokenRepository;
  private readonly userSessionRepository: UserSessionRepository;
  private readonly loggerService: LoggerService;
  private readonly config: Config;
  private timer: NodeJS.Timeout | undefined;
  private currentRun: Promise<void> = Promise.resolve();

  public constructor(
    oneTimeTokenRepository: OneTimeTokenRepository,
    userSessionRepository: UserSessionRepository,
    loggerService: LoggerService,
    config: Config,
  ) {
    this.oneTimeTokenRepository = oneTimeTokenRepository;
    this.userSessionRepository = userSessionRepository;
    this.loggerService = loggerService;
    this.config = config;
  }

  public start(): void {
    this.currentRun = this.run();

    this.timer = setInterval(() => {
      this.currentRun = this.run();
    }, cleanupIntervalMs);
  }

  public async stop(): Promise<void> {
    clearInterval(this.timer);

    await this.currentRun;
  }

  public async run(): Promise<void> {
    try {
      await this.oneTimeTokenRepository.deleteExpired();

      // A refresh token is issued at `lastRotatedAt`, so past its lifetime no valid token for the session exists.
      const refreshTokenLifetimeMs = this.config.token.refresh.expiresIn * 1000;
      await this.userSessionRepository.deleteLastRotatedBefore(new Date(Date.now() - refreshTokenLifetimeMs));
    } catch (error) {
      this.loggerService.error({ message: 'Failed to delete expired auth data', err: error });
    }
  }
}
