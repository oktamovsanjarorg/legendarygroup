import type { PaymentMethod } from '@lg/contracts';
import { useState } from 'react';
import { useMe } from '../session/session.js';

/**
 * T-309: oxirgi to'lov usuli qurilmada, xodim bo'yicha (bitta telefonda ikki xodim bo'lsa — har biriniki).
 * Faqat muvaffaqiyatli to'lovdan keyin yoziladi: tanlab, keyin bekor qilingan usul eslanmaydi.
 * localStorage ishlamasa (Telegram WebView cheklovi) — standart `cash`, xato chiqmaydi.
 */
const keyOf = (userId: string) => `lg.payMethod.${userId}`;

export function readPayMethod<T extends PaymentMethod>(
  userId: string,
  allowed: readonly T[],
  fallback: T,
): T {
  try {
    const saved = localStorage.getItem(keyOf(userId));
    return allowed.find((m) => m === saved) ?? fallback;
  } catch {
    return fallback;
  }
}

export function savePayMethod(userId: string, method: PaymentMethod): void {
  try {
    localStorage.setItem(keyOf(userId), method);
  } catch {
    /* eslab qolinmaydi — keyingi safar standart */
  }
}

/** `[usul, tanlash, eslab qolish]` — `remember` to'lov saqlangach chaqiriladi. */
export function usePayMethod<T extends PaymentMethod>(allowed: readonly T[], fallback: T) {
  const { id } = useMe();
  const [method, setMethod] = useState<T>(() => readPayMethod(id, allowed, fallback));
  const remember = (m: PaymentMethod) => savePayMethod(id, m);
  return [method, setMethod, remember] as const;
}
