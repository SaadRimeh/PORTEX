import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { Prisma } from '@prisma/client';
import { env } from './config/env.ts';
import { AppError } from './common/errors.ts';
import { checkDatabase, prisma } from './infrastructure/database.ts';
import { metricsMiddleware, metricsRegistry } from './infrastructure/metrics.ts';
import { authenticate } from './middlewares/authenticate.ts';
import { requirePermission } from './middlewares/authorize.ts';
import { authRouter } from './modules/auth/auth.routes.ts';
import { containerRouter } from './modules/containers/container.routes.ts';
import { holdRouter } from './modules/holds/hold.routes.ts';
import { customsRouter } from './modules/customs/customs.routes.ts';
import { financeRouter } from './modules/finance/finance.routes.ts';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.ts';
import { yardRouter } from './modules/yard/yard.routes.ts';
import { gateRouter } from './modules/gate/gate.routes.ts';
import { resourceRouter } from './modules/resources/resource.routes.ts';
import { vesselRouter } from './modules/vessels/vessel.routes.ts';
import { equipmentRouter } from './modules/equipment/equipment.routes.ts';
import { workOrderRouter } from './modules/work-orders/work-order.routes.ts';
import { reportRouter } from './modules/reports/report.routes.ts';
import { integrationRouter } from './modules/integrations/integration.routes.ts';
import { reeferRouter } from './modules/reefer/reefer.routes.ts';
import { notificationRouter } from './modules/notifications/notification.routes.ts';
import { userRouter } from './modules/users/user.routes.ts';

const logger = pino({
  level: env.LOG_LEVEL,
  redact: ['req.headers.authorization', 'req.headers.cookie', 'password', 'token', 'refreshToken'],
});

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:'], styleSrc: ["'self'", "'unsafe-inline'"], scriptSrc: ["'self'"], connectSrc: ["'self'", 'ws:', 'wss:'] } } }));
  app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger, genReqId: (request) => String(request.headers['x-request-id'] ?? randomUUID()) }));
  app.use((request, response, next) => { request.requestId = String(request.id); response.setHeader('x-request-id', request.requestId); next(); });
  app.use(metricsMiddleware);

  app.get('/health/live', (_request, response) => response.json({ status: 'ok', service: 'portex-backend', time: new Date().toISOString() }));
  app.get('/health/ready', async (_request, response) => {
    const database = await checkDatabase();
    response.status(database ? 200 : 503).json({ status: database ? 'ready' : 'not_ready', checks: { database } });
  });

  app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false }), authRouter);

  const openapi = swaggerJSDoc({
    definition: {
      openapi: '3.0.3',
      info: { title: 'PORTEX API', version: '0.1.0', description: 'Demonstration Terminal Operating System API. Simulated integrations are not certified.' },
      servers: [{ url: '/api/v1' }],
      components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
      security: [{ bearerAuth: [] }],
      paths: {
        '/auth/login': { post: { security: [], summary: 'Authenticate a user', responses: { '200': { description: 'Access token and user' }, '401': { description: 'Invalid credentials' } } } },
        '/containers': { get: { summary: 'List container visits', responses: { '200': { description: 'Paginated visits' } } }, post: { summary: 'Create a container visit', responses: { '201': { description: 'Created' }, '422': { description: 'Invalid ISO 6346 number or payload' } } } },
        '/dashboard': { get: { summary: 'Get database-backed KPIs', responses: { '200': { description: 'Current KPIs' } } } },
      },
    },
    apis: [],
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  app.use(rateLimit({ windowMs: 60_000, limit: env.RATE_LIMIT_MAX, standardHeaders: 'draft-8', legacyHeaders: false }));
  app.use('/api/v1', authenticate);
  app.use('/api/v1/containers', containerRouter);
  app.use('/api/v1/containers', holdRouter);
  app.use('/api/v1/customs', customsRouter);
  app.use('/api/v1', financeRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/yard', yardRouter);
  app.use('/api/v1/gate', gateRouter);
  app.use('/api/v1', resourceRouter);
  app.use('/api/v1', vesselRouter);
  app.use('/api/v1', equipmentRouter);
  app.use('/api/v1/work-orders', workOrderRouter);
  app.use('/api/v1/reports', reportRouter);
  app.use('/api/v1/integrations', integrationRouter);
  app.use('/api/v1/containers', reeferRouter);
  app.use('/api/v1/notifications', notificationRouter);
  app.use('/api/v1/users', userRouter);
  app.get('/api/v1/metrics', requirePermission('settings.manage'), async (_request, response) => { response.type(metricsRegistry.contentType).send(await metricsRegistry.metrics()); });
  app.get('/api/v1/roles', requirePermission('user.manage'), async (_request, response) => response.json({ data: await prisma.role.findMany({ include: { permissions: { include: { permission: true } } } }) }));

  const notFoundHandler: RequestHandler = (request, _response, next) => next(new AppError('NOT_FOUND', `Route ${request.method} ${request.path} not found`, 404));
  app.use(notFoundHandler);
  const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
    let statusCode = 500; let code = 'INTERNAL_ERROR'; let message = 'An unexpected error occurred'; let details: unknown;
    if (error instanceof AppError) { statusCode = error.statusCode; code = error.code; message = error.message; details = error.details; }
    else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') { statusCode = 409; code = 'CONFLICT'; message = 'A unique record already exists'; }
    else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') { statusCode = 409; code = 'CONCURRENT_UPDATE'; message = 'The record changed concurrently; retry the operation'; }
    else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2010' && JSON.stringify(error.meta).includes('40001')) { statusCode = 409; code = 'CONCURRENT_UPDATE'; message = 'The record changed concurrently; retry the operation'; }
    else if (error instanceof Prisma.PrismaClientUnknownRequestError && (error.message.includes('40001') || error.message.includes('could not serialize'))) { statusCode = 409; code = 'CONCURRENT_UPDATE'; message = 'The record changed concurrently; retry the operation'; }
    else if (error instanceof Prisma.PrismaClientUnknownRequestError && error.message.includes('exclusion constraint')) { statusCode = 409; code = 'CONFLICT'; message = 'The requested schedule conflicts with an existing record'; }
    request.log[statusCode >= 500 ? 'error' : 'warn']({ err: error, requestId: request.requestId }, message);
    response.status(statusCode).json({ error: { code, message, ...(details !== undefined ? { details } : {}), requestId: request.requestId } });
  };
  app.use(errorHandler);
  return app;
}
