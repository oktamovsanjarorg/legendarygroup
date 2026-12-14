import type { AnswerKeyView, CreateOnlineTestRequest } from '@lg/contracts';
import { parseQuickEntry } from './attempt-map.js';

export interface OnlineForm {
  title: string;
  questions: string;
  variants: '4' | '5';
  timeLimit: string;
  /** `datetime-local` qiymati (Toshkent vaqti), bo'sh — muddatsiz. */
  closesAt: string;
}

const intIn = (v: string, min: number, max: number): number | null => {
  if (!/^\d{1,3}$/u.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
};

/** MT-12 forma → API so'rovi; noto'g'ri bo'lsa null (MainButton o'chiq). */
export function toCreateRequest(
  f: OnlineForm,
  groupId: string,
  date: string,
): CreateOnlineTestRequest | null {
  const title = f.title.trim();
  const questionCount = intIn(f.questions, 1, 300);
  const timeLimitMin = f.timeLimit === '' ? undefined : intIn(f.timeLimit, 1, 600);
  if (!title || title.length > 120 || questionCount === null || timeLimitMin === null) return null;
  const closesAt = f.closesAt ? `${f.closesAt}:00+05:00` : undefined;
  return {
    groupId,
    title,
    date,
    questionCount,
    scale: 'percent',
    settings: {
      variants: Number(f.variants),
      reveal: 'after_close',
      ...(timeLimitMin ? { timeLimitMin } : {}),
      ...(closesAt ? { closesAt } : {}),
    },
  };
}

/** Kalit katakchalari: harf, null (bo'sh) yoki «?» (server tushunadi, lekin oldindan ko'rsatib bo'lmaydi). */
export function keyCells(text: string, count: number, variants: number): (string | null)[] {
  const { answers } = parseQuickEntry(text, count, variants);
  return Array.from({ length: count }, (_, i) => answers[String(i + 1)] ?? null);
}

/** Saqlangan kalit → tahrir matni (`1a 2b …`); harf bo'lmagan javoblar — `N?`. */
export function keyText(view: AnswerKeyView): string {
  return view.answers
    .map((a, i) => {
      if (!a) return null;
      if (a.t === 'choice' && 'v' in a) return `${i + 1}${a.v}`;
      return null;
    })
    .filter(Boolean)
    .join(' ');
}
