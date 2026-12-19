import type { AuthUser, StaffViewKind, StaffViewResult } from '@lg/contracts';
import { createContext, type ReactNode, useContext } from 'react';

/**
 * Ko'rish rejimi (Sanjar, 2026-12-18): ega/admin o'quvchi yoki ota-ona ilovasini AYNAN ular
 * ko'radigandek ochadi. Server ko'rilayotgan foydalanuvchi nomidan 30 daqiqalik faqat-o'qish
 * tokenini beradi; ilova shu token bilan qayta yuklanadi — barcha ekranlar va API javoblari
 * haqiqiy o'quvchi/ota-ona bilan bir xil. Yozuvchi so'rovlar serverda 403 (`VIEW_READ_ONLY`).
 */
export interface ViewSession {
  accessToken: string;
  /** ISO — token tugash vaqti (undan keyin rejimdan chiqiladi). */
  expiresAt: string;
  view: StaffViewKind;
  /** Kim sifatida ko'rilyapti (tasmada). */
  name: string;
  user: AuthUser;
}

const KEY = 'lg_view_session';

/** Saqlangan sessiya; muddati o'tgan bo'lsa — o'chiriladi va `null`. */
export function loadViewSession(nowMs: number): ViewSession | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as ViewSession;
    if (Date.parse(s.expiresAt) > nowMs) return s;
    globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    // Buzilgan yozuv — rejim yo'q.
  }
  return null;
}

/** Sessiyani saqlab, ilovani qayta yuklaydi — endi o'quvchi/ota-ona sifatida ochiladi. */
export function enterViewSession(r: StaffViewResult): void {
  const s: ViewSession = {
    accessToken: r.accessToken,
    expiresAt: r.expiresAt,
    view: r.view,
    name: r.name,
    user: { ...r.user, roles: [r.view] },
  };
  globalThis.sessionStorage?.setItem(KEY, JSON.stringify(s));
  globalThis.location?.reload();
}

/** Rejimdan chiqish: token o'chadi, ilova xodimning o'z hisobi bilan qayta ochiladi. */
export function exitViewSession(): void {
  try {
    globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    // Saqlash yo'q — baribir qayta yuklanadi.
  }
  globalThis.location?.reload();
}

const ViewSessionContext = createContext<ViewSession | null>(null);

export function ViewSessionProvider(p: { value: ViewSession | null; children: ReactNode }) {
  return <ViewSessionContext.Provider value={p.value}>{p.children}</ViewSessionContext.Provider>;
}

/** Joriy ko'rish sessiyasi (`null` — oddiy rejim; provayder yo'q — testlar, Storybook). */
export function useViewSession(): ViewSession | null {
  return useContext(ViewSessionContext);
}
