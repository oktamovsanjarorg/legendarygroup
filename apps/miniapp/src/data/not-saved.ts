import { useSyncExternalStore } from 'react';

/**
 * Internet yoʻq paytda yozilgan, aloqa tiklangach server rad etgan davomat/baholar. Ilgari jimgina
 * yoʻqolardi; endi foydalanuvchi «Tushunarli» demaguncha (yoki shu darsni qayta saqlamaguncha)
 * qurilmada turadi va hamma sahifada koʻrinadi.
 */
export interface NotSaved {
  lessonId: string;
  kind: 'attendance' | 'grades';
  /** Navbatga qoʻyilganda yozilgan dars nomi; eski navbat yozuvida boʻlmasligi mumkin. */
  label?: QueueLabel;
  /** Server javobi: nega saqlanmadi. */
  reason: string;
}

export interface QueueLabel {
  groupName: string;
  /** ISO vaqt. */
  startsAt: string;
  /** Kim va nima yozilgandi: «Kelmadi: Aliyev Jasur» yoki «Aliyev Jasur 90». */
  who: string;
}

const KEY = 'lg.not-saved';
const NONE: readonly NotSaved[] = [];
let items: readonly NotSaved[] | null = null;
const listeners = new Set<() => void>();

function load(): readonly NotSaved[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as NotSaved[]) : NONE;
  } catch {
    return NONE;
  }
}

export const notSaved = (): readonly NotSaved[] => (items ??= load());

function write(next: readonly NotSaved[]): void {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* xotirada qoladi */
  }
  for (const l of listeners) l();
}

type Ref = Pick<NotSaved, 'lessonId' | 'kind'>;
const same = (a: Ref, b: Ref) => a.lessonId === b.lessonId && a.kind === b.kind;

/** Bir dars uchun bitta yozuv — oxirgisi. */
export const addNotSaved = (n: NotSaved): void =>
  write([...notSaved().filter((x) => !same(x, n)), n]);

export function clearNotSaved(ref: Ref): void {
  if (notSaved().some((x) => same(x, ref))) write(notSaved().filter((x) => !same(x, ref)));
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useNotSaved = (): readonly NotSaved[] => useSyncExternalStore(subscribe, notSaved);

/** Test uchun: xotiradagi nusxani unutadi (`localStorage` tozalangandan keyin). */
export const reloadNotSaved = (): void => {
  items = null;
};
