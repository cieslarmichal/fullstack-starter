import { errorReasons } from '@packages/contracts';

import { OperationNotValidError } from '../../../../common/errors/operationNotValidError.ts';
import { ResourceNotFoundError } from '../../../../common/errors/resourceNotFoundError.ts';
import type { LoggerService } from '../../../../common/logger/loggerService.ts';
import type { ExecutionContext } from '../../../../common/types/executionContext.ts';
import type { DatabaseClient } from '../../../../infrastructure/database/databaseClient.ts';
import type { UserRepository } from '../../domain/repositories/userRepository.ts';
import type { UserSessionRepository } from '../../domain/repositories/userSessionRepository.ts';
import type { PasswordService } from '../services/passwordService.ts';

interface ChangePasswordData {
  readonly userId: string;
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly currentSessionId?: string | undefined;
}

export class ChangePasswordAction {
  private readonly userRepository: UserRepository;
  private readonly loggerService: LoggerService;
  private readonly passwordService: PasswordService;
  private readonly userSessionRepository: UserSessionRepository;
  private readonly databaseClient: DatabaseClient;

  public constructor(
    userRepository: UserRepository,
    loggerService: LoggerService,
    passwordService: PasswordService,
    userSessionRepository: UserSessionRepository,
    databaseClient: DatabaseClient,
  ) {
    this.userRepository = userRepository;
    this.loggerService = loggerService;
    this.passwordService = passwordService;
    this.userSessionRepository = userSessionRepository;
    this.databaseClient = databaseClient;
  }

  public async execute(data: ChangePasswordData, context: ExecutionContext): Promise<void> {
    const { userId, currentPassword, newPassword, currentSessionId } = data;

    this.loggerService.debug({
      message: 'Password change attempt',
      requestId: context.requestId,
      userId,
    });

    const user = await this.userRepository.findById(userId);

    if (!user || user.isDeleted) {
      throw new ResourceNotFoundError({
        resource: 'User',
        reason: 'User not found',
        userId,
      });
    }

    const isCurrentPasswordValid = await this.passwordService.comparePasswords(currentPassword, user.password);

    if (!isCurrentPasswordValid) {
      // Not a 401: the session is fine, and clients answer a 401 by refreshing the token and retrying.
      throw new OperationNotValidError({ reason: errorReasons.currentPasswordIncorrect, userId });
    }

    this.passwordService.validatePassword(newPassword);

    const hashedPassword = await this.passwordService.hashPassword(newPassword);

    await this.databaseClient.transaction(async (tx) => {
      await this.userRepository.update(userId, { password: hashedPassword }, tx);

      // Sign out every other device; the session that performed the change stays active.
      await this.userSessionRepository.revokeAllForUser(userId, currentSessionId, tx);
    });

    this.loggerService.info({
      message: 'Password changed successfully',
      requestId: context.requestId,
      userId,
    });
  }
}
