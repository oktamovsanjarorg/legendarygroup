import { errorMessages, isErrorCode } from '@lg/i18n';

/** API xatosi — server formati `{ code, message, details, requestId }` (07 §2). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export interface RequestInit {
  method?: string;
  body?: unknown;
  /** `false` — 401'da tokenni yangilamaydi (masalan, kirishning o'zi). */
  retry?: boolean;
  /** Qo'shimcha sarlavhalar (masalan `Idempotency-Key`, BR-11). */
  headers?: Record<string, string>;
}

/** Tokensiz xom so'rov (yangilash strategiyasi uchun). */
export type RawSend = (path: string, init: SendInit) => Promise<Response>;

type SendInit = Pick<RequestInit, 'method' | 'body' | 'headers'>;

/**
 * Yangi access token olish strategiyasi: web — httpOnly refresh cookie (ADR 0006),
 * Mini App — `initData`ni qayta almashtirish (T-007). Olinmasa — `null`.
 */
export type Renew = (send: RawSend) => Promise<string | null>;

type Fetch = typeof fetch;

/**
 * API klient. Access token — faqat xotirada (XSS'da localStorage'dan o'g'irlanmasin).
 * 401 → **bitta** yangilash (single-flight, ADR 0006: parallel ikki refresh server tomonida
 * o'g'irlik deb baholanadi va barcha sessiyalar bekor bo'ladi), so'ng so'rov bir marta qaytariladi.
 */
export class ApiClient {
  private accessToken: string | null = null;
  private renewing: Promise<boolean> | null = null;
  onSessionEnd: () => void = () => undefined;
  /**
   * Ko'rish rejimi (xodim o'quvchi/ota-ona panelini ko'radi): matn bo'lsa — faqat o'qish, GET'dan
   * boshqa so'rov serverga yuborilmaydi va shu matn bilan `VIEW_READ_ONLY` xatosi qaytadi.
   */
  readOnly: string | null = null;

  constructor(
    private readonly renew: Renew,
    private readonly base = '/api',
    private readonly fetchFn: Fetch = (...a) => fetch(...a),
  ) {}

  setToken(token: string | null): void {
    this.accessToken = token;
  }

  get hasToken(): boolean {
    return this.accessToken !== null;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (this.readOnly !== null && (init.method ?? 'GET') !== 'GET')
      throw new ApiError(403, 'VIEW_READ_ONLY', this.readOnly);
    const res = await this.send(path, init, true);
    if (res.status === 401 && init.retry !== false) {
      if (await this.refresh()) return this.request<T>(path, { ...init, retry: false });
      this.onSessionEnd();
    }
    return this.parse<T>(res);
  }

  /** Fayl (masalan chek PDF) — xato bo'lsa `ApiError`. */
  async blob(path: string, retry = true): Promise<Blob> {
    const res = await this.send(path, {}, true);
    if (res.status === 401 && retry) {
      if (await this.refresh()) return this.blob(path, false);
      this.onSessionEnd();
    }
    if (!res.ok) return this.parse<never>(res);
    return res.blob();
  }

  /** Strategiya orqali yangi token (parallel chaqiruvlar — bitta so'rov). */
  refresh(): Promise<boolean> {
    this.renewing ??= this.renew(async (p, i) => {
      const res = await this.send(p, i, false);
      // Limit (429) — sessiya tugagani emas: chaqiruvchiga o'z matni bilan xato bo'lib boradi.
      if (res.status === 429) await this.parse(res);
      return res;
    })
      .then((token) => {
        this.accessToken = token;
        return token !== null;
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 429) throw e;
        this.accessToken = null;
        return false;
      })
      .finally(() => {
        this.renewing = null;
      });
    return this.renewing;
  }

  private send(path: string, init: SendInit, withToken: boolean): Promise<Response> {
    const headers: Record<string, string> = { ...init.headers };
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    if (withToken && this.accessToken) headers['authorization'] = `Bearer ${this.accessToken}`;
    return this.fetchFn(`${this.base}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'same-origin',
    });
  }

  private async parse<T>(res: Response): Promise<T> {
    if (res.status === 204) return undefined as T;
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (res.ok) return body as T;
    const code = typeof body?.['code'] === 'string' ? body['code'] : 'HTTP_ERROR';
    const message =
      typeof body?.['message'] === 'string'
        ? body['message']
        : isErrorCode(code)
          ? errorMessages[code]
          : errorMessages.HTTP_ERROR;
    throw new ApiError(
      res.status,
      code,
      message,
      body?.['requestId'] as string | undefined,
      body?.['details'],
    );
  }
}

/** `ApiError` bo'lsa — server matni, aks holda umumiy matn. */
export const errorText = (e: unknown): string =>
  e instanceof ApiError ? e.message : errorMessages.HTTP_ERROR;
