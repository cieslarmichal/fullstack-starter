export const postgresErrorCodes = {
  uniqueViolation: '23505',
  serializationFailure: '40001',
} as const;

type PostgresErrorCode = (typeof postgresErrorCodes)[keyof typeof postgresErrorCodes];

export const isPostgresError = (error: unknown, code: PostgresErrorCode): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  if ('code' in error && error.code === code) {
    return true;
  }

  // Drizzle wraps driver errors, the original pg error is available as `cause`.
  return 'cause' in error && isPostgresError(error.cause, code);
};
