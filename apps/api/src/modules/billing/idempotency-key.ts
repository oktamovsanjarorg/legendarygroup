import { HttpStatus } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AppException } from '../../common/errors/app.exception.js';

/**
 * Pul kirim-chiqimi (to'lov, qaytarish) kalitsiz yozilmaydi (BR-11). Faqat sarlavhadan:
 * IdempotencyInterceptor ham shu kalitni band qiladi (parallel — 409).
 */
export function requireIdempotencyKey(req: FastifyRequest): string {
  const raw = req.headers['idempotency-key'];
  const key = typeof raw === 'string' ? raw.trim() : '';
  if (!key) throw new AppException(HttpStatus.BAD_REQUEST, 'IDEMPOTENCY_KEY_REQUIRED');
  return key;
}
