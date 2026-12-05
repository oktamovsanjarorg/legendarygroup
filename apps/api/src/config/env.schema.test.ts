import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.schema.js';

const valid = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://u:p@localhost:5434/db',
  REDIS_URL: 'redis://localhost:6380',
  INTERNAL_API_TOKEN: 'x'.repeat(32),
  S3_REGION: 'eu-central-1',
  S3_BUCKET_FILES: 'lg-local-files',
  TELEGRAM_BOT_TOKEN: '1:' + 'a'.repeat(30),
  TELEGRAM_BOT_USERNAME: 'legendary_dev_bot',
  PUBLIC_APP_URL: 'https://app.lg.uz',
  TELEGRAM_MINIAPP_URL: 'https://app.lg.uz/app/',
  JWT_ACCESS_SECRET: 'j'.repeat(32),
  CORS_ORIGINS: 'http://localhost:5173, http://localhost:5174',
};

describe('Config env validatsiyasi (T-004)', () => {
  it("to'g'ri env qabul qilinadi, standartlar va CORS ro'yxati", () => {
    const c = validateEnv(valid);
    expect(c.PORT).toBe(3000);
    expect(c.LOG_LEVEL).toBe('info');
    expect(c.CORS_ORIGINS).toEqual(['http://localhost:5173', 'http://localhost:5174']);
  });

  it.each([
    'NODE_ENV',
    'DATABASE_URL',
    'REDIS_URL',
    'INTERNAL_API_TOKEN',
    'JWT_ACCESS_SECRET',
    'CORS_ORIGINS',
    'TELEGRAM_BOT_USERNAME',
    'PUBLIC_APP_URL',
    'TELEGRAM_MINIAPP_URL',
  ])("%s yo'q bo'lsa ilova ishga tushmaydi (yashirin standart yo'q)", (key) => {
    const env = Object.fromEntries(Object.entries(valid).filter(([k]) => k !== key));
    expect(() => validateEnv(env)).toThrow(key);
  });

  it.each([
    ['DATABASE_URL', 'mysql://localhost/db'],
    ['REDIS_URL', 'http://localhost:6380'],
    ['INTERNAL_API_TOKEN', 'short'],
    ['NODE_ENV', 'prod'],
    ['PORT', '70000'],
    ['TELEGRAM_BOT_USERNAME', 'legendary_dev'],
    ['PUBLIC_APP_URL', 'ftp://app.lg.uz'],
  ])("%s=%s noto'g'ri", (key, value) => {
    expect(() => validateEnv({ ...valid, [key]: value })).toThrow(key);
  });

  it('xato xabarida sir qiymati chiqmaydi', () => {
    const secret = 'S3cr3t-value-that-must-not-leak';
    expect(() => validateEnv({ ...valid, INTERNAL_API_TOKEN: secret })).toThrow(
      expect.not.objectContaining({ message: expect.stringContaining(secret) }),
    );
  });

  it('ADR 0010: utest — ikkalasi bo‘sh (o‘chiq) yoki ikkalasi birga', () => {
    expect(validateEnv({ ...valid, UTEST_API_URL: '', UTEST_API_KEY: '' }).UTEST_API_URL).toBe(
      undefined,
    );
    const on = validateEnv({
      ...valid,
      UTEST_API_URL: 'https://utest.example/api/v1',
      UTEST_API_KEY: 'k'.repeat(64),
    });
    expect(on.UTEST_API_KEY).toHaveLength(64);
    expect(() => validateEnv({ ...valid, UTEST_API_URL: 'https://utest.example/api/v1' })).toThrow(
      'UTEST_API_KEY',
    );
    expect(() => validateEnv({ ...valid, UTEST_API_KEY: 'k'.repeat(64) })).toThrow('UTEST_API_KEY');
  });
});
