import { type Answers, parseQuickEntry } from './attempt-map.js';

/** Ustoz yozgan javoblar: savollar soni alohida soʻralmaydi — eng katta raqam yoki harflar soni. */
export interface AnswerSheet {
  count: number;
  /** Har savol harfi; javobsizi — null. */
  cells: (string | null)[];
  missing: number[];
  /** Tushunarsiz boʻlaklar: «5: x». */
  bad: string[];
  /** Ikki marta yozilgan savol raqamlari: biri xato terilgan. */
  twice: number[];
  /** Ishlatilgan eng katta variant (a=1 … f=6). */
  variants: number;
}

/** Bitta savol raqami eng koʻpi shuncha: xato terilgan «1234a» minglab katak ochmasin. */
const TOP = 999;
const LETTERS = 'abcdef';

/** `1 - a`, `1–a`, `1. A,` — hammasi bir xil oʻqiladi; `1234` (faqat raqam) — a b c d. */
function clean(text: string): string {
  const flat = text.normalize('NFKC').replace(/[–—]/gu, '-');
  if (!/\d/u.test(flat)) return flat.replace(/[.;,|/]+/gu, '');
  if (!/^[\s1-6.;,]+$/u.test(flat)) return flat.replace(/[.;,|/]+(?=\s|$)/gu, ' ');
  return flat.replace(/[1-6]/gu, (d) => LETTERS[Number(d) - 1] ?? d);
}

/** `1a 1b` — ikkinchisi birinchisini jimgina bosib ketmasin. */
function repeated(text: string): number[] {
  const nums = [...text.matchAll(/(\d{1,3})\s*[).:-]?\s*[^\s\d,;]+/gu)].map((m) => Number(m[1]));
  return [...new Set(nums.filter((q, i) => nums.indexOf(q) !== i))];
}

const maxQuestion = (answers: Answers) => Math.max(0, ...Object.keys(answers).map(Number));

export function readAnswers(text: string): AnswerSheet {
  const flat = clean(text);
  const { answers, errors } = parseQuickEntry(flat, TOP, LETTERS.length);
  const wrong = errors.map((e) => Number.parseInt(e, 10)).filter((q) => q <= TOP);
  const count = Math.max(maxQuestion(answers), ...wrong, 0);
  const cells = Array.from({ length: count }, (_, i) => answers[String(i + 1)] ?? null);
  return {
    count,
    cells,
    missing: cells.flatMap((c, i) => (c || wrong.includes(i + 1) ? [] : [i + 1])),
    bad: errors,
    twice: repeated(flat),
    variants: Math.max(0, ...cells.map((c) => (c ? LETTERS.indexOf(c) + 1 : 0))),
  };
}

const LINE = /^\s*(?:(\d{1,3})\s*[-–.):]\s*)?(\S.*)$/u;

/** Yozma savollar: variantlilardan keyin, har qatorda bitta; raqamsiz qator — navbatdagi savol. */
export function readWritten(text: string, after: number): { count: number; missing: number[] } {
  const seen = new Set<number>();
  let next = after + 1;
  for (const line of text.split(/\r?\n/u)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const q = m[1] ? Number(m[1]) : next;
    seen.add(q);
    next = q + 1;
  }
  const count = Math.max(0, Math.max(after, ...seen) - after);
  const all = Array.from({ length: count }, (_, i) => after + 1 + i);
  return { count, missing: all.filter((q) => !seen.has(q)) };
}

/** «3, 5–9, 12». */
export function rangesText(nums: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < nums.length; i++) {
    const from = nums[i] ?? 0;
    let to = from;
    while (nums[i + 1] === to + 1) to = nums[++i] ?? to;
    parts.push(to === from ? `${from}` : `${from}${to === from + 1 ? ', ' : '–'}${to}`);
  }
  return parts.join(', ');
}
