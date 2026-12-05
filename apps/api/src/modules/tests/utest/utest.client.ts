import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../common/errors/app.exception.js';
import { UtestResultsSchema, type UtestResults } from './utest.schema.js';

/** ADR 0010: utest hamkor API. `null` — env sozlanmagan (503 `UTEST_DISABLED`). */
export const UTEST_CLIENT = Symbol('UTEST_CLIENT');

export interface UtestClient {
  /** Test va natijalar. Topilmasa yoki test boshqa ustozniki bo'lsa — 404 `UTEST_TEST_NOT_FOUND`. */
  results(code: string, teacherTelegramId: bigint): Promise<UtestResults>;
}

const TIMEOUT_MS = 15_000;

type Fetch = typeof fetch;

/** `baseUrl` — `.../api/v1` (utest global prefiksi), oxiridagi `/` olib tashlanadi. */
export function httpUtestClient(baseUrl: string, apiKey: string, doFetch: Fetch = fetch) {
  const root = baseUrl.replace(/\/+$/, '');
  return {
    async results(code: string, teacherTelegramId: bigint): Promise<UtestResults> {
      let res: Response;
      try {
        res = await doFetch(`${root}/partner/v1/tests/${encodeURIComponent(code)}/results`, {
          headers: {
            authorization: `Bearer ${apiKey}`,
            'x-teacher-telegram-id': teacherTelegramId.toString(),
            accept: 'application/json',
          },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        throw new AppException(HttpStatus.BAD_GATEWAY, 'UTEST_UNAVAILABLE');
      }
      if (res.status === 404) throw new AppException(HttpStatus.NOT_FOUND, 'UTEST_TEST_NOT_FOUND');
      if (!res.ok) throw new AppException(HttpStatus.BAD_GATEWAY, 'UTEST_UNAVAILABLE');
      const parsed = UtestResultsSchema.safeParse(await res.json().catch(() => null));
      if (!parsed.success) throw new AppException(HttpStatus.BAD_GATEWAY, 'UTEST_UNAVAILABLE');
      return parsed.data;
    },
  } satisfies UtestClient;
}
