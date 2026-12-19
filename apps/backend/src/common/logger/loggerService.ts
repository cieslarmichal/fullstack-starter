import { type Logger as PinoLogger } from 'pino';

import { sanitizeLogData } from './sanitizeLogData.ts';

interface LogPayload {
  readonly message: string;
  // Stable, filterable event name. Use values from securityEvents.ts for security-relevant events.
  readonly event?: string;
  readonly [key: string]: unknown;
}

// All payloads pass through sanitizeLogData: secrets (passwords, tokens) are redacted,
// so callers cannot leak them into the logs by accident.
export class LoggerService {
  private readonly pinoLogger: PinoLogger;

  public constructor(pinoLogger: PinoLogger) {
    this.pinoLogger = pinoLogger;
  }

  public error(payload: LogPayload): void {
    const { message, context } = this.prepare(payload);

    this.pinoLogger.error(context, message);
  }

  public warn(payload: LogPayload): void {
    const { message, context } = this.prepare(payload);

    this.pinoLogger.warn(context, message);
  }

  public info(payload: LogPayload): void {
    const { message, context } = this.prepare(payload);

    this.pinoLogger.info(context, message);
  }

  public debug(payload: LogPayload): void {
    if (!this.pinoLogger.isLevelEnabled('debug')) {
      return;
    }

    const { message, context } = this.prepare(payload);

    this.pinoLogger.debug(context, message);
  }

  private prepare(payload: LogPayload): { message: string; context: Record<string, unknown> } {
    const { message, ...context } = payload;

    return {
      message,
      context: sanitizeLogData(context) as Record<string, unknown>,
    };
  }
}
