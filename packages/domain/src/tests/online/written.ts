import { KEY_LIMITS } from './key.js';
import type { Expected } from './grade.js';
import { parseNumber } from './normalize.js';

/**
 * T-280: yozma savollar kaliti. Har qatorda bitta savol: `31: 12,5`, `32-Navoiy | Navoi`; savol raqamisiz qatorlar
 * `from` dan ketma-ket. Bitta raqamli javob — `numeric`, qolgani — `text` (lotin/kirill farqsiz, `uz+cyr`).
 */
export interface ParsedWritten {
  /** `to - from + 1` uzunlikda; null — shu savol kiritilmagan. */
  answers: (Expected | null)[];
  errors: string[];
}

const LINE = /^\s*(?:(\d{1,3})\s*[-–.):]\s*)?(.+?)\s*$/u;

function expectedOf(raw: string): Expected | null {
  const alts = raw
    .split('|')
    .map((a) => a.trim())
    .filter(Boolean)
    .slice(0, KEY_LIMITS.maxAlternatives);
  if (alts.length === 0) return null;
  const first = alts[0] as string;
  if (alts.length === 1 && parseNumber(first)) return { t: 'numeric', v: first };
  return {
    t: 'text',
    any: alts.map((a) => a.slice(0, KEY_LIMITS.maxTextAnswerLen)),
    norm: 'uz+cyr',
  };
}

export function parseWrittenKey(text: string, from: number, to: number): ParsedWritten {
  const count = Math.max(0, to - from + 1);
  const answers: (Expected | null)[] = Array.from({ length: count }, () => null);
  const errors: string[] = [];
  let next = from;
  for (const line of text.split(/\r?\n/u)) {
    if (!line.trim()) continue;
    const m = LINE.exec(line);
    const q = m?.[1] ? Number(m[1]) : next;
    const exp = m?.[2] ? expectedOf(m[2]) : null;
    if (!exp) errors.push(`«${line.trim().slice(0, 30)}» qatorida javob yoʻq.`);
    else if (q < from || q > to)
      errors.push(`${q}-savol yozma emas (yozma savollar ${from}–${to}).`);
    else if (answers[q - from]) errors.push(`${q}-savol ikki marta yozilgan.`);
    else answers[q - from] = exp;
    next = q + 1;
  }
  return { answers, errors };
}

/** Kalit → tahrir matni (qaytarish uchun): `31: 12`, `32: Navoiy | Navoi`. */
export function writtenKeyText(answers: readonly (Expected | null)[], from: number): string {
  return answers
    .map((a, i) => {
      if (a?.t === 'numeric') return `${from + i}: ${a.v}`;
      if (a?.t === 'text') return `${from + i}: ${a.any.join(' | ')}`;
      return null;
    })
    .filter(Boolean)
    .join('\n');
}
