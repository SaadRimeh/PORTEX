import client from 'prom-client';
import type { RequestHandler } from 'express';

client.collectDefaultMetrics({ prefix: 'portex_' });
const requestDuration = new client.Histogram({ name: 'portex_http_request_duration_seconds', help: 'HTTP request duration', labelNames: ['method','route','status'] as const, buckets: [0.01,0.025,0.05,0.1,0.25,0.5,1,2,5] });
const requestTotal = new client.Counter({ name: 'portex_http_requests_total', help: 'HTTP requests', labelNames: ['method','route','status'] as const });

export const metricsMiddleware: RequestHandler = (request, response, next) => {
  const stop = requestDuration.startTimer();
  response.on('finish', () => {
    const labels = { method: request.method, route: request.route?.path ? String(request.route.path) : request.path, status: String(response.statusCode) };
    stop(labels); requestTotal.inc(labels);
  });
  next();
};

export const metricsRegistry = client.register;
