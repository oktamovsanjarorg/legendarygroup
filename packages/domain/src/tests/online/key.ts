import { LETTERS, normalizeLetter } from './normalize.js';

/** utest `01 §10` chegaralari. */
export const KEY_LIMITS = {
  minQuestions: 1,
  maxQuestions: 200,
  minVariants: 2,
  maxVariants: 6,
  maxSections: 12,
  maxTextAnswerLen: 120,
  maxAlternatives: 8,
} as const;

export interface ParsedKey {
  /** `count` uzunlikda; null — shu savol kalitda yo'q. */
  letters: (string | null)[];
  /** Bo'sh emas — kalit saqlanmaydi (BR-44). */
  errors: string[];
}

const NUMBERED = /(\d{1,3})\s*[-–.):]?\s*([a-fа-еA-FА-Е])(?![a-zа-я])/giu;

/** `1-a 2-b`, `1a 2b`, `1) A`: ≥ 3 ta topilsa — savol raqami bo'yicha joylashtiriladi (tartibsiz ham bo'lsa). */
function numbered(text: string, count: number): (string | null)[] | null {
  // Hammasi raqam ("1234") — harflar ketma-ketligi, raqamlangan emas
  if (/^[\d\s,;.]+$/u.test(text)) return null;
  const hits = [...text.matchAll(NUMBERED)];
  if (hits.length < 3) return null;
  const out: (string | null)[] = Array.from({ length: Math.max(count, 0) }, () => null);
  for (const m of hits) {
    const q = Number(m[1]);
    if (q >= 1) out[q - 1] = normalizeLetter(m[2] ?? '');
  }
  return out;
}

/** Ketma-ket: `abcd`, `a b c d`, `а б в г`, `1234`; `-`/`_` — tushib qolgan savol. */
function sequential(text: string): (string | null)[] {
  const chars = [...text.replace(/[\s,;.|/]+/gu, '')];
  const allDigits = chars.length > 0 && chars.every((c) => /\d/u.test(c));
  return chars.map((c) =>
    (/\d/u.test(c) && !allDigits) || c === '-' || c === '_' ? null : (normalizeLetter(c) ?? c),
  );
}

/** "89 va 90", "12–20", "3, 5 va 7". */
export function rangeText(nums: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < nums.length; i++) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === (nums[j] as number) + 1) j++;
    parts.push(j > i + 1 ? `${nums[i]}–${nums[j]}` : `${nums[i]}`);
    if (j === i + 1) parts.push(`${nums[j]}`);
    i = j;
  }
  return parts.length > 1
    ? `${parts.slice(0, -1).join(', ')} va ${parts.at(-1)}`
    : (parts[0] ?? '');
}

function countErrors(raw: readonly (string | null)[], count: number, all: boolean): string[] {
  const given = raw.filter((x) => x !== null).length;
  const missing = Array.from({ length: count }, (_, i) => i + 1).filter((q) => !raw[q - 1]);
  if (raw.length > count) {
    return [
      `${all ? 'Kalitda' : 'Qatorda'} ${raw.length} ta javob bor, savollar soni ${count} ta.`,
    ];
  }
  if (!all || missing.length === 0) return [];
  return [
    `Kalitda ${given} ta javob bor, savollar soni ${count} ta. ${rangeText(missing)} tushib qolganga oʻxshaydi.`,
  ];
}

/**
 * Variantli kalit (utest `01 §4.2`, BR-44). count — savollar soni, variants — variantlar soni (4 → a..d).
 * Xato aniq tilda: qaysi savol yetishmaydi, qaysi savolda chegaradan tashqari harf.
 */
export function parseKey(text: string, count: number, variants = 4): ParsedKey {
  return parseLetters(text, count, variants, true);
}

/**
 * T-279 (FR-TST-7): qogʻoz testda oʻquvchining javoblar qatori — kalit bilan bir xil yozuv (`abcd…`, `1a 2b`,
 * kirill, raqam), lekin boʻsh savol xato emas (`-`/`_` yoki qator qisqa). Xato — ortiqcha javob yoki variant emas.
 */
export function parseAnswerRow(text: string, count: number, variants = 4): ParsedKey {
  return parseLetters(text, count, variants, false);
}

function parseLetters(text: string, count: number, variants: number, all: boolean): ParsedKey {
  const t = text.normalize('NFKC').trim().replace(/\s+/gu, ' ');
  const raw = numbered(t, count) ?? sequential(t);
  const max =
    LETTERS[Math.min(Math.max(variants, KEY_LIMITS.minVariants), KEY_LIMITS.maxVariants) - 1] ??
    'd';
  const errors = countErrors(raw, count, all);
  const letters = Array.from({ length: count }, (_, i) => raw[i] ?? null);
  letters.forEach((l, i) => {
    if (l === null) return;
    if (!LETTERS.includes(l) || l.length !== 1)
      errors.push(`${i + 1}-savolda «${l}» — variant emas.`);
    else if (l > max) {
      errors.push(`${i + 1}-savolda «${l}» bor, lekin variantlar soni ${variants} ta (a–${max}).`);
    }
  });
  return { letters: letters.map((l) => (l && LETTERS.includes(l) && l <= max ? l : null)), errors };
}
