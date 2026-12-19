import type { SecurityEvent } from '../common/logger/securityEvents.ts';
import type { UserRole } from '../common/types/userRole.ts';

declare module 'fastify' {
  interface FastifyRequest {
    user?: {
      userId: string;
      email: string;
      role: UserRole;
    };
    // Set by the error handler, written out once in the request completion log line.
    failure?: Error;
    // Set by routes to mark a successful request as a security event, written out in the same log line.
    securityEvent?: {
      event: SecurityEvent;
      userId: string;
      role: UserRole;
    };
  }
}

export {};
