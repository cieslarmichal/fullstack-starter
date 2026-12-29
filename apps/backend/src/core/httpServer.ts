import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyMultipart from '@fastify/multipart';
import fastifyRateLimit from '@fastify/rate-limit';
import { type TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { fastify, type FastifyInstance, type FastifyRequest } from 'fastify';
import type { FastifySchemaValidationError } from 'fastify/types/schema.js';

import { createRefreshTokenCookie } from '../common/auth/refreshTokenCookie.ts';
import { TokenService } from '../common/auth/tokenService.ts';
import { BaseError } from '../common/errors/baseError.ts';
import { InputNotValidError } from '../common/errors/inputNotValidError.ts';
import { IdService } from '../common/id/idService.ts';
import { ImageOptimizationService } from '../common/imageOptimization/imageOptimizationService.ts';
import { type LoggerService } from '../common/logger/loggerService.ts';
import { securityEvents } from '../common/logger/securityEvents.ts';
import { S3ClientFactory, type S3Config } from '../common/s3/s3ClientFactory.ts';
import { S3Service } from '../common/s3/s3Service.ts';
import type { DatabaseClient } from '../infrastructure/database/databaseClient.ts';
import { imageRoutes } from '../modules/image/imageRoutes.ts';
import { userRoutes } from '../modules/user/routes/userRoutes.ts';

import { type Config } from './config.ts';
import type { EmailQueueService } from './emailQueueService.ts';

const maxBodySize = 10 * 1024 * 1024; // 10MB
const slowRequestThresholdMs = 1000;

const noiseUrlPatterns = [
  /^\/robots\.txt(\?|$)/,
  /^\/favicon\.ico(\?|$)/,
  /^\/apple-touch-icon[\w-]*\.png(\?|$)/,
  /^\/\.well-known\//,
  /^\/wp-(admin|login|content|includes)/,
];

function isNoiseRequest(request: FastifyRequest): boolean {
  return (
    request.method === 'OPTIONS' ||
    request.url.startsWith('/health') ||
    noiseUrlPatterns.some((pattern) => pattern.test(request.url))
  );
}

const errorStatusCodes: Record<string, number> = {
  InputNotValidError: 400,
  OperationNotValidError: 400,
  UnauthorizedAccessError: 401,
  ForbiddenAccessError: 403,
  AccountDisabledError: 403,
  ResourceNotFoundError: 404,
  ResourceAlreadyExistsError: 409,
  ExternalServiceError: 502,
};

// Security events that are part of normal use: logged as info, all others as warn.
const routineSecurityEvents: unknown[] = [securityEvents.loginSucceeded];

const securityEventsByError: Record<string, string> = {
  ForbiddenAccessError: securityEvents.accessForbidden,
  AccountDisabledError: securityEvents.accountDisabledAccess,
};

function getStatusCode(error: Error): number {
  if (error instanceof BaseError) {
    return errorStatusCodes[error.name] ?? 500;
  }

  // Errors from Fastify and its plugins (rate limit, malformed JSON, too large body) carry their own status.
  if ('statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode;
  }

  return 500;
}

export class HttpServer {
  public readonly fastifyServer: FastifyInstance;
  private readonly loggerService: LoggerService;
  private readonly config: Config;
  private readonly databaseClient: DatabaseClient;
  private readonly emailQueueService: EmailQueueService;

  public constructor(
    config: Config,
    loggerService: LoggerService,
    databaseClient: DatabaseClient,
    emailQueueService: EmailQueueService,
  ) {
    this.config = config;
    this.loggerService = loggerService;
    this.databaseClient = databaseClient;
    this.emailQueueService = emailQueueService;

    this.fastifyServer = fastify({
      bodyLimit: maxBodySize,
      logger: false,
      connectionTimeout: 30000,
      keepAliveTimeout: 5000,
      requestTimeout: 30000,
      // Never accept a request id from the client, it would let anyone forge log correlation.
      requestIdHeader: false,
      genReqId: () => IdService.generateUuid(),
      // Trust only the proxy directly in front of the app (Fly). `true` would trust the left-most X-Forwarded-For
      // entry, which the client controls, letting anyone dodge per-IP rate limits. Raise the hop count by one for
      // every additional proxy in front of Fly (e.g. Cloudflare).
      trustProxy: (_address, hop) => hop < 1,
    }).withTypeProvider<TypeBoxTypeProvider>();
  }

  public async start(): Promise<void> {
    const { host, port } = this.config.server;

    this.setupErrorHandler();

    await this.fastifyServer.register(fastifyCookie, { secret: this.config.cookie.secret });
    await this.fastifyServer.register(fastifyCors, {
      origin: this.config.frontendUrl,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['X-Request-ID'],
    });
    // Uploads are buffered in memory, so the parser itself has to reject anything bigger than an allowed image.
    await this.fastifyServer.register(fastifyMultipart, {
      limits: { fileSize: this.config.image.maxFileSizeBytes, files: 1, fields: 5, parts: 6 },
    });
    await this.fastifyServer.register(fastifyRateLimit, {
      global: true,
      max: this.config.rateLimit.global.max,
      timeWindow: this.config.rateLimit.global.timeWindow,
      keyGenerator: (request) => request.ip,
    });

    // This is a JSON/image API, never something that should be framed, sniffed or allowed to load subresources.
    // Images may be embedded by the frontend on another origin, so Cross-Origin-Resource-Policy must stay open.
    this.fastifyServer.addHook('onSend', (_request, reply, _payload, done) => {
      reply.header('X-Content-Type-Options', 'nosniff');
      reply.header('X-Frame-Options', 'DENY');
      reply.header('Referrer-Policy', 'no-referrer');
      reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      reply.header(
        'Content-Security-Policy',
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      );
      reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
      reply.header('Cross-Origin-Opener-Policy', 'same-origin');
      reply.header('Cross-Origin-Resource-Policy', 'cross-origin');
      reply.removeHeader('X-Powered-By');
      done();
    });

    this.fastifyServer.addHook('onRequest', (request, reply, done) => {
      reply.header('X-Request-ID', request.id);

      done();
    });

    this.fastifyServer.addHook('onResponse', (request, reply, done) => {
      if (isNoiseRequest(request)) {
        done();
        return;
      }

      this.logRequest(request, reply.statusCode, reply.elapsedTime);

      done();
    });

    await this.registerRoutes();

    await this.fastifyServer.listen({ port, host });

    this.loggerService.info({ message: 'HTTP Server started', port, host });
  }

  public async stop(): Promise<void> {
    this.loggerService.info({ message: 'Stopping HTTP server' });

    await this.fastifyServer.close();

    this.loggerService.info({ message: 'HTTP server stopped' });
  }

  // One line per request. Levels: debug for routine reads, info for writes and client errors (4xx),
  // warn for security events (`event` field, see securityEvents.ts) and slow requests, error for server errors.
  private logRequest(request: FastifyRequest, statusCode: number, elapsedTimeMs: number): void {
    const durationMs = Math.round(elapsedTimeMs * 100) / 100;

    const logPayload = {
      message: 'Request completed',
      requestId: request.id,
      ip: request.ip,
      method: request.method,
      url: request.url,
      statusCode,
      durationMs,
      userId: request.user?.userId,
      role: request.user?.role,
      ...request.securityEvent,
      ...this.describeFailure(request, statusCode),
    };

    const event = 'event' in logPayload ? logPayload.event : undefined;
    const isSuspicious = event !== undefined && !routineSecurityEvents.includes(event);

    const isRead = request.method === 'GET' || request.method === 'HEAD';

    if (statusCode >= 500) {
      this.loggerService.error({ ...logPayload, userAgent: request.headers['user-agent'] });
    } else if (isSuspicious || durationMs >= slowRequestThresholdMs) {
      this.loggerService.warn({ ...logPayload, userAgent: request.headers['user-agent'] });
    } else if (statusCode >= 400 || !isRead || event !== undefined) {
      this.loggerService.info({ ...logPayload, userAgent: request.headers['user-agent'] });
    } else {
      this.loggerService.debug(logPayload);
    }
  }

  private setupErrorHandler(): void {
    const refreshTokenCookie = createRefreshTokenCookie(this.config);

    this.fastifyServer.setSchemaErrorFormatter((errors, dataVar) => {
      const { instancePath, message } = errors[0] as FastifySchemaValidationError;

      return new InputNotValidError({
        reason: `${dataVar}${instancePath} ${message || 'error'}`,
      });
    });

    // Errors are not logged here: they are attached to the request and written out once, in its completion line.
    this.fastifyServer.setErrorHandler((error: Error, request, reply) => {
      request.failure = error;

      const statusCode = getStatusCode(error);

      if (error.name === 'AccountDisabledError') {
        // Clear refresh token cookie to prevent token refresh with disabled account
        reply.clearCookie(refreshTokenCookie.name, refreshTokenCookie.options);
      }

      if (error instanceof BaseError && statusCode !== 500) {
        return reply.status(statusCode).send(error.toJSON());
      }

      if (statusCode === 429) {
        return reply
          .status(429)
          .send({ name: 'TooManyRequestsError', message: error.message || 'Rate limit exceeded' });
      }

      // Protocol-level problems raised by Fastify and its plugins (malformed JSON, payload too large, unsupported
      // media type, ...) are client errors and must not be reported as 500.
      if (statusCode >= 400 && statusCode < 500) {
        return reply.status(statusCode).send({
          name: 'InvalidRequestError',
          message: statusCode === 413 ? 'Payload too large' : 'Invalid request',
        });
      }

      return reply.status(500).send({ name: 'InternalServerError', message: 'Internal server error' });
    });
  }

  private describeFailure(request: FastifyRequest, statusCode: number): Record<string, unknown> {
    const error = request.failure;

    if (!error) {
      return {};
    }

    if (statusCode >= 500) {
      return { error: error.name, err: error };
    }

    const { event, userId, ...errorContext } = (
      error instanceof BaseError ? error.context : { reason: error.message }
    ) as Record<string, unknown>;

    return {
      error: error.name,
      event: event ?? (statusCode === 429 ? securityEvents.rateLimited : securityEventsByError[error.name]),
      userId: request.user?.userId ?? userId,
      errorContext,
    };
  }

  private async registerRoutes(): Promise<void> {
    const tokenService = new TokenService(this.config);

    const s3Config: S3Config = {
      accessKeyId: this.config.aws.accessKeyId,
      secretAccessKey: this.config.aws.secretAccessKey,
      region: this.config.aws.region,
      endpoint: this.config.aws.endpoint,
    };
    const s3Client = S3ClientFactory.create(s3Config);
    const s3Service = new S3Service(s3Client);
    const imageOptimizationService = new ImageOptimizationService();

    await this.fastifyServer.register(imageRoutes, {
      databaseClient: this.databaseClient,
      s3Service,
      loggerService: this.loggerService,
      config: this.config,
      tokenService,
      imageOptimizationService,
    });

    await this.fastifyServer.register(userRoutes, {
      databaseClient: this.databaseClient,
      config: this.config,
      loggerService: this.loggerService,
      tokenService,
      emailQueueService: this.emailQueueService,
    });

    this.fastifyServer.get('/health', async (_request, reply) => {
      try {
        await this.databaseClient.testConnection();
        return await reply.status(200).send({ status: 'healthy' });
      } catch (error) {
        this.loggerService.error({
          message: 'Health check failed',
          err: error,
        });
        return await reply.status(500).send({ status: 'unhealthy' });
      }
    });
  }
}
