import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Integratsiya testlari uchun soxta utest `partner/v1` (utest `ADR-104` qoidalari bilan). */
export interface FakeUtest {
  url: string;
  key: string;
  /** Kod → test; `owner` — utest'dagi test egasining Telegram ID'si. */
  tests: Map<string, { owner: number; body: Record<string, unknown> }>;
  down: boolean;
  close: () => Promise<void>;
}

export async function startFakeUtest(): Promise<FakeUtest> {
  const fake = { key: 'k'.repeat(64), tests: new Map(), down: false } as Omit<
    FakeUtest,
    'url' | 'close'
  >;
  const server: Server = createServer((req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (fake.down) return send(500, {});
    if (req.headers.authorization !== `Bearer ${fake.key}`) return send(401, {});
    const code = /\/partner\/v1\/tests\/([^/]+)\/results$/.exec(req.url ?? '')?.[1];
    const test = code ? fake.tests.get(code) : undefined;
    // Test egasi so'rovdagi ustoz bo'lmasa — 404 (utest `canReadTest`).
    if (!test || req.headers['x-teacher-telegram-id'] !== String(test.owner)) return send(404, {});
    return send(200, test.body);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  return Object.assign(fake, {
    url: `http://127.0.0.1:${port}/api/v1`,
    close: () => new Promise<void>((r) => server.close(() => r())),
  });
}

export const utestBody = (
  code: string,
  attempts: Array<{ telegramId: number; name: string; rawScore: number; math: number }>,
  resultsVisible = true,
) => ({
  version: 1,
  test: {
    code,
    title: 'DTM sinov — 1-blok',
    status: 'published',
    resultsVisible,
    maxScore: 41.5,
    link: `https://t.me/Utestappbot?startapp=${code}`,
    sections: [
      { title: 'Matematika', fromQ: 1, toQ: 10, max: 31 },
      { title: null, fromQ: 11, toQ: 15, max: 10.5 },
    ],
  },
  attempts: attempts.map((a) => ({
    telegramId: a.telegramId,
    name: a.name,
    rawScore: a.rawScore,
    maxScore: 41.5,
    percent: 0,
    sections: [
      { title: 'Matematika', fromQ: 1, toQ: 10, raw: a.math },
      { title: null, fromQ: 11, toQ: 15, raw: a.rawScore - a.math },
    ],
  })),
});
