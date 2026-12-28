import type { MyOnlineTestItem } from '@lg/contracts';

/** Javoblar: savol raqami (satr) → xom javob; null — o'chirilgan. */
export type Answers = Record<string, string | null>;

const LETTERS = 'abcdef';
const BLANK = new Set(['-', '_', '.']);
/** Kirill va katta harflar ham qabul qilinadi: «А Б В Г» → a b c d. */
// «с» — roʻyxatda yoʻq harf: faqat rus klaviaturasida lotin «c» oʻrniga bosilgan boʻladi.
const CYR: Record<string, string> = { а: 'a', б: 'b', в: 'c', г: 'd', д: 'e', е: 'f', с: 'c' };

function letter(ch: string, variants: number): string | null | undefined {
  const c = ch.toLowerCase();
  if (BLANK.has(c)) return null;
  const l = CYR[c] ?? c;
  const i = LETTERS.indexOf(l);
  return i >= 0 && i < variants ? l : undefined;
}

/**
 * «Tez kiritish»: `abcd-a…` (1-savoldan ketma-ket) yoki `1a 2b 15c` (raqamli). Noto'g'ri belgi
 * yoki savollar sonidan ortig'i — `errors`ga; to'g'rilari baribir qo'llanadi.
 */
export function parseQuickEntry(
  text: string,
  count: number,
  variants: number,
): { answers: Answers; errors: string[] } {
  const numbered = /\d/u.test(text);
  const tokens = numbered
    ? [...text.matchAll(/(\d{1,3})\s*[).:-]?\s*([^\s\d,;]+)/gu)].map(
        (m) => [Number(m[1]), m[2] ?? ''] as const,
      )
    : [...text.replace(/[\s,;]+/gu, '')].map((ch, i) => [i + 1, ch] as const);
  const answers: Answers = {};
  const errors: string[] = [];
  for (const [q, raw] of tokens) {
    const value = raw.length === 1 ? letter(raw, variants) : undefined;
    if (q < 1 || q > count) errors.push(`${q}`);
    else if (value === undefined) errors.push(`${q}: ${raw}`);
    else answers[String(q)] = value;
  }
  return { answers, errors };
}

/** Javob berilmagan savollar raqamlari. */
export function blanks(answers: Answers, count: number): number[] {
  const out: number[] = [];
  for (let q = 1; q <= count; q++) if (!answers[String(q)]?.trim()) out.push(q);
  return out;
}

/** Server va telefon soati farqi: taymer server vaqtidan hisoblanadi (telefon soati noto'g'ri bo'lsa ham). */
export const clockSkew = (serverNow: string, localMs: number) => Date.parse(serverNow) - localMs;

export function remainingMs(
  deadlineAt: string | null,
  localMs: number,
  skew: number,
): number | null {
  if (!deadlineAt) return null;
  return Math.max(0, Date.parse(deadlineAt) - (localMs + skew));
}

/** `1:05:09` yoki `04:59`. */
export function countdown(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`;
}

export type TestAction = 'start' | 'continue' | 'result' | 'none';

/** Ro'yxatdagi test bosilganda nima qilinadi. */
export function actionOf(item: MyOnlineTestItem): TestAction {
  const a = item.attempt;
  if (a?.status === 'started') return item.state === 'open' ? 'continue' : 'result';
  if (a) return 'result';
  return item.state === 'open' ? 'start' : 'none';
}
