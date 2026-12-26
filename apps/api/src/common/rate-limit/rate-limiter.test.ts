import type { Redis } from 'ioredis';
import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rate-limiter.js';

const rule = { scope: 's', limit: 1, windowS: 60 };
const limiter = (exec: () => Promise<unknown>) => {
  const chain = { incr: () => chain, ttl: () => chain, exec };
  return new RateLimiter({ multi: () => chain } as unknown as Redis);
};
const down = () => Promise.reject(new Error('ECONNREFUSED'));

describe('RateLimiter.hitOpen (T-534): Redis ishlamasa kirish to‘xtamaydi', () => {
  it('Redis xatosi — o‘tkazadi (`hit` esa xato beradi)', async () => {
    await expect(limiter(down).hitOpen(rule, 'ip')).resolves.toBeUndefined();
    await expect(limiter(down).hit(rule, 'ip')).rejects.toThrow('ECONNREFUSED');
  });

  it('Redis javob bermay osilsa — qisqa kutib o‘tkazadi', async () => {
    const hang = () => new Promise<never>(() => undefined);
    await expect(limiter(hang).hitOpen(rule, 'ip')).resolves.toBeUndefined();
  });

  it('limit oshgani baribir 429', async () => {
    const over = () =>
      Promise.resolve([
        [null, 2],
        [null, 30],
      ]);
    await expect(limiter(over).hitOpen(rule, 'ip')).rejects.toMatchObject({ status: 429 });
  });
});
