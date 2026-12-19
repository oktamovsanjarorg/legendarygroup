import type { RoleCode, TelegramAuthResult } from '@lg/contracts';
import { ApiClient } from '@lg/ui-core';

const AUTH_URL = '/api/auth/telegram';

/** `public/boot.js` ilova kodidan oldin boshlagan kirish so'rovi. */
interface BootAuth {
  body: string;
  res: Promise<Response>;
}

/**
 * `boot.js`ning kirish javobi — faqat bir marta va faqat so'rov tanasi aynan bir xil bo'lsa
 * (shu initData va rol). Boshqa rol bilan kirilsa yoki u ishga tushmagan bo'lsa — `null`.
 */
export function bootAuth(url: string, init: RequestInit | undefined): Promise<Response> | null {
  const w = globalThis as { __lgBootAuth?: BootAuth };
  const boot = w.__lgBootAuth;
  if (!boot || url !== AUTH_URL || init?.method !== 'POST' || init.body !== boot.body) return null;
  w.__lgBootAuth = undefined;
  return boot.res;
}

/**
 * Mini App klienti: refresh cookie yo'q (T-007 — sessiyasiz, 15 daq access token).
 * Token eskirsa — `initData` faol rol bilan qayta almashtiriladi (single-flight `ApiClient`'da).
 */
export function createApi(initData: string, activeRole: () => RoleCode | undefined): ApiClient {
  return new ApiClient(
    async (send) => {
      const res = await send('/auth/telegram', {
        method: 'POST',
        body: { initData, role: activeRole() },
      });
      if (!res.ok) return null;
      const r = (await res.json()) as TelegramAuthResult;
      return r.next === 'done' ? r.accessToken : null;
    },
    '/api',
    (input, init) => bootAuth(String(input), init) ?? fetch(input, init),
  );
}

/**
 * Ko'rish rejimi klienti: token serverdan tayyor, `initData` bilan yangilanmaydi (xodim
 * hisobiga qaytib qolmasin) — muddati tugasa 401 → rejimdan chiqiladi. Klientda ham faqat
 * o'qish (server baribir 403 qaytaradi).
 */
export function createViewApi(accessToken: string, readOnly: string): ApiClient {
  const api = new ApiClient(() => Promise.resolve(null));
  api.setToken(accessToken);
  api.readOnly = readOnly;
  return api;
}
