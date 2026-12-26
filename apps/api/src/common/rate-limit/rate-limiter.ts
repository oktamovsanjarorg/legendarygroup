import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { ErrorCode } from '@lg/i18n';
import type { Redis } from 'ioredis';
import { AppException } from '../errors/app.exception.js';
import { REDIS_TOKEN } from '../redis/redis.tokens.js';

export interface RateLimit {
  /** Kalit maqsadi, masalan `login:phone`. */
  scope: string;
  limit: number;
  windowS: number;
  /** 429 javobi kodi (matni `@lg/i18n`da); berilmasa — `TOO_MANY_REQUESTS`. */
  code?: ErrorCode;
}

/** `hitOpen` Redis javobini shuncha kutadi — uzilgan Redis kirishni osiltirib qo'ymasin. */
const OPEN_TIMEOUT_MS = 500;

/**
 * Redis "fixed window" hisoblagich (07 §3: login 5/daq ...). Limitdan oshsa —
 * 429 `TOO_MANY_REQUESTS` va `retryAfter` (soniya).
 */
@Injectable()
export class RateLimiter {
  private readonly logger = new Logger(RateLimiter.name);

  constructor(@Inject(REDIS_TOKEN) private readonly redis: Redis) {}

  async hit(rule: RateLimit, subject: string): Promise<void> {
    const key = `rl:${rule.scope}:${subject}`;
    const [[, count], [, ttl]] = (await this.redis.multi().incr(key).ttl(key).exec()) as [
      [unknown, number],
      [unknown, number],
    ];
    if (ttl < 0) await this.redis.expire(key, rule.windowS);
    if (count > rule.limit) {
      throw new AppException(HttpStatus.TOO_MANY_REQUESTS, rule.code ?? 'TOO_MANY_REQUESTS', {
        retryAfter: ttl > 0 ? ttl : rule.windowS,
      });
    }
  }

  /**
   * `hit`, lekin Redis javob bermasa o'tkazib yuboradi (fail-open): kirish yo'llarida hisoblagich
   * ishlamagani uchun hech kim tizimdan tashqarida qolmasin.
   */
  async hitOpen(rule: RateLimit, subject: string): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Redis javob bermadi')), OPEN_TIMEOUT_MS);
    });
    try {
      await Promise.race([this.hit(rule, subject), timeout]);
    } catch (err) {
      if (err instanceof AppException) throw err;
      this.logger.warn({ scope: rule.scope, err }, 'Rate limit tekshirilmadi (Redis)');
    } finally {
      clearTimeout(timer);
    }
  }

  /** Muvaffaqiyatli kirishdan keyin hisoblagichni tozalash. */
  async reset(rule: RateLimit, subject: string): Promise<void> {
    await this.redis.del(`rl:${rule.scope}:${subject}`);
  }
}
