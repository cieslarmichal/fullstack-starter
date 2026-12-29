import { isPostgresError, postgresErrorCodes } from './postgresError.ts';

// Serializable transactions may be aborted by Postgres when they race on the same rows.
// Such failures are expected and safe to retry from scratch.
export const withSerializationRetry = async <T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= maxAttempts || !isPostgresError(error, postgresErrorCodes.serializationFailure)) {
        throw error;
      }
    }
  }
};
