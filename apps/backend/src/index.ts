import { LoggerServiceFactory } from './common/logger/loggerServiceFactory.ts';
import { Application } from './core/application.ts';

// Has to stay below `kill_timeout` in fly.toml.
const shutdownTimeoutMs = 25_000;

let isShuttingDown = false;

const fatalLogger = LoggerServiceFactory.create({ logLevel: 'error' });

export const finalErrorHandler = async (error: unknown, signal?: string): Promise<void> => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  let exitCode = signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : 1;

  if (exitCode !== 0) {
    fatalLogger.error({ message: 'Application fatal error', err: error, signal });
  }

  setTimeout(() => {
    fatalLogger.error({ message: 'Graceful shutdown timed out' });
    process.exit(1);
  }, shutdownTimeoutMs).unref();

  try {
    await Application.stop();
  } catch (stopError) {
    fatalLogger.error({ message: 'Graceful shutdown failed', err: stopError });
    exitCode = 1;
  }

  process.exit(exitCode);
};

process.on('unhandledRejection', (error) => finalErrorHandler(error, 'unhandledRejection'));
process.on('uncaughtException', (error) => finalErrorHandler(error, 'uncaughtException'));
process.on('SIGINT', () => finalErrorHandler(new Error('SIGINT received'), 'SIGINT'));
process.on('SIGTERM', () => finalErrorHandler(new Error('SIGTERM received'), 'SIGTERM'));

try {
  await Application.start();
} catch (error) {
  await finalErrorHandler(error, 'startup');
}
