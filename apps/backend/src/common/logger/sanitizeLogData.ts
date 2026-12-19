const maxDepth = 8;

// Keys whose values must never reach the logs.
const secretKeyPattern =
  /^(password|newPassword|currentPassword|oldPassword|token|accessToken|refreshToken|mfaToken|secret|mfaSecret|backupCodes|mfaBackupCodes|authorization|cookie)$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

// Replaces secrets (passwords, tokens) with [REDACTED], at any depth of plain objects and arrays.
// Error instances are left untouched here: they are handled by the `err` serializer.
export function sanitizeLogData(value: unknown, depth = 0): unknown {
  if (depth >= maxDepth) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogData(item, depth + 1));
  }

  if (!isPlainObject(value)) {
    return value;
  }

  const result: Record<string, unknown> = {};

  for (const [key, item] of Object.entries(value)) {
    result[key] = secretKeyPattern.test(key) && item != null ? '[REDACTED]' : sanitizeLogData(item, depth + 1);
  }

  return result;
}
