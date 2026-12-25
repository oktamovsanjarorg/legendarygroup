import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import type { FastifyServerOptions } from 'fastify';
import type { EnvService } from '../../config/env.service.js';
import { genRequestId } from './request-id.js';

/** Logga tushmasligi kerak bo'lgan maydonlar (sirlar, PII). */
const REDACT = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-internal-token"]',
  'req.headers["idempotency-key"]',
  'res.headers["set-cookie"]',
];

/** Yuklab olish havolasidagi token logga tushmaydi (ADR 0011). */
export const maskUrl = (url: string | undefined): string | undefined =>
  url?.replace(/(\/api\/downloads\/)[^/?#]+/, '$1[yashirilgan]');

export function createFastifyOptions(env: EnvService): FastifyServerOptions {
  const level = env.get('LOG_LEVEL');
  const pretty = env.get('NODE_ENV') === 'development';

  return {
    genReqId: genRequestId,
    // Javobda ham shu ID — mijoz xatoni xabar qilganda ishlatadi.
    requestIdLogLabel: 'requestId',
    // Faqat ichki tarmoqdagi proksiga (Caddy) ishonamiz: to'g'ridan-to'g'ri kelgan mijozning
    // X-Forwarded-For'i e'tiborsiz — IP bo'yicha limitni soxta sarlavha bilan aylanib bo'lmaydi.
    trustProxy: 'loopback, linklocal, uniquelocal',
    bodyLimit: 1024 * 1024,
    logger: {
      level,
      redact: { paths: REDACT, censor: '[yashirilgan]' },
      serializers: {
        req: (req: { method: string; url?: string; host?: string; ip?: string }) => ({
          method: req.method,
          url: maskUrl(req.url),
          host: req.host,
          remoteAddress: req.ip,
        }),
      },
      ...(pretty && {
        transport: { target: 'pino-pretty', options: { singleLine: true, colorize: true } },
      }),
    },
  };
}

const NEST_LEVELS: Record<string, LogLevel[]> = {
  fatal: ['fatal'],
  error: ['fatal', 'error'],
  warn: ['fatal', 'error', 'warn'],
  info: ['fatal', 'error', 'warn', 'log'],
  debug: ['fatal', 'error', 'warn', 'log', 'debug'],
  trace: ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'],
  silent: [],
};

/**
 * Nest ilova logger'i: development'da o'qiladigan matn, boshqa muhitlarda JSON (06 §6: Loki).
 * `bufferLogs` ishlatilmaydi — ishga tushish xatolari va alert'lar yo'qolmasligi uchun.
 */
export function createNestLogger(env: EnvService): ConsoleLogger {
  return new ConsoleLogger({
    json: env.get('NODE_ENV') !== 'development',
    logLevels: NEST_LEVELS[env.get('LOG_LEVEL')] ?? NEST_LEVELS['info'],
  });
}
