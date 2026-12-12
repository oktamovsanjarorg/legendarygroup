import { useIsFetching } from '@tanstack/react-query';
import { type AnyRouter, useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';

/**
 * C-01 ochilish ekrani (T-242): logotip `index.html`da — ilova kodi kelguncha ham ko'rinadi.
 * Kirish, kod va birinchi ma'lumot kutilayotganda ekranni yopib turadi: oraliq skeletlar
 * ko'rinmaydi, foydalanuvchi logotipdan to'g'ri tayyor ekranga o'tadi.
 */
const FADE_MS = 220;
/** Ma'lumotlar orasidagi (zanjir so'rov) qisqa pauza — hali tugamagan. */
const SETTLE_MS = 60;
/** Server sekin bo'lsa ham logotip shundan ortiq ushlab turmaydi: ekran o'z skeletini ko'rsatadi. */
const MAX_WAIT_MS = 4000;

export function hideSplash(doc: Document = document): void {
  const el = doc.getElementById('splash');
  if (!el || el.classList.contains('out')) return;
  el.classList.add('out');
  // So'nayotgan logotip endi «holat» emas: ekran o'quvchisi va testlar uni ko'rmaydi.
  el.removeAttribute('role');
  el.setAttribute('aria-hidden', 'true');
  setTimeout(() => el.remove(), FADE_MS);
}

/** Ma'lumot kutmaydigan ekran (rol tanlash, xush kelibsiz, xato, tanishtiruv) — darhol ochiladi. */
export function SplashEnd() {
  useEffect(() => hideSplash(), []);
  return null;
}

/** Birinchi ekran tayyor (marshrut yuklangan, birinchi so'rovlar tugagan) — logotip ketadi. */
export function useSplashUntilSettled(router: AnyRouter, onDone: () => void): void {
  const routed = useRouterState({
    router,
    select: (s) => s.status === 'idle' && s.resolvedLocation !== undefined,
  });
  const pending = useIsFetching({ predicate: (q) => q.state.status === 'pending' });
  useEffect(() => {
    const id = setTimeout(hideSplash, MAX_WAIT_MS);
    return () => clearTimeout(id);
  }, []);
  const settled = routed && pending === 0;
  useEffect(() => {
    if (!settled) return;
    const id = setTimeout(() => {
      hideSplash();
      onDone();
    }, SETTLE_MS);
    return () => clearTimeout(id);
  }, [settled, onDone]);
}
