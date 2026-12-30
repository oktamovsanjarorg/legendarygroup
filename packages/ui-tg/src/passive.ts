import { createContext, createElement, type ReactNode } from 'react';

/**
 * Passiv hudud (T-164): keng ekranda chap paneldagi ro'yxat pastdagi tugma va «Orqaga»ni
 * egallamaydi — ular faqat o'ng paneldagi (asosiy) ekranniki.
 */
export const PassiveContext = createContext(false);

export function PassiveControls({
  active = true,
  children,
}: {
  active?: boolean;
  children: ReactNode;
}) {
  // `active` almashsa ham daraxt o'zgarmaydi — ro'yxat holati (qidiruv matni) saqlanadi.
  return createElement(PassiveContext.Provider, { value: active }, children);
}
