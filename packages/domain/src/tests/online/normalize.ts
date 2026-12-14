/**
 * T-270 BR-43: javoblarni normalizatsiya (utest `01 §4`). skdmath `packages/shared/src/quick-key.ts` bilan bir xil
 * qoidalar: kirill harflar alifbo o'rni bo'yicha (а б в г д е → a b c d e f; в — uchinchi, ya'ni c), raqam 1..6 → a..f.
 */
const CYRILLIC = 'абвгде';
export const LETTERS = 'abcdef';

/** Bitta belgi → a..f; tanilmasa null. `①`, `⒜` NFKC'da `1`, `(a)` bo'ladi. */
export function normalizeLetter(ch: string): string | null {
  const c = ch
    .normalize('NFKC')
    .toLowerCase()
    .replace(/^\((.)\)$/u, '$1');
  if (c.length !== 1) return null;
  if (LETTERS.includes(c)) return c;
  const cyr = CYRILLIC.indexOf(c);
  if (cyr >= 0) return LETTERS[cyr] ?? null;
  if (/^[1-6]$/u.test(c)) return LETTERS[Number(c) - 1] ?? null;
  return null;
}

/** O'quvchi javobi: "B", "б", "2" → "b"; bo'sh, "-", "_", "." → null (belgilanmagan). */
export function normalizeChoice(value: string | null | undefined): string | null {
  const v = (value ?? '').trim();
  if (v === '' || v === '-' || v === '_' || v === '.') return null;
  return normalizeLetter(v);
}

const APOSTROPHES = /[ʻʼ'‘’`´ʹ′]/gu;
const TRAILING_PUNCT = /[.,!?;]+$/u;

/** Kirill → lotin (o'zbek), `norm: 'uz+cyr'` uchun: кислород = kislorod. */
const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k',
  л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's',
  ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q',
  ғ: "g'", ҳ: 'h',
}; // prettier-ignore

export interface TextNorm {
  /** Kirill matnni lotinga o'girib solishtirish. */
  cyr?: boolean;
  /** `H2SO4` = `H2 SO4`. */
  ignoreSpaces?: boolean;
}

/** Matnli javob: NFKC, kichik harf, apostroflar bitta, ortiqcha bo'shliq va oxirgi tinish belgisi yo'q. */
export function normalizeText(value: string, o: TextNorm = {}): string {
  let s = value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('uz');
  s = s.replace(APOSTROPHES, "'").replace(TRAILING_PUNCT, '').trim();
  if (o.cyr) s = [...s].map((ch) => TRANSLIT[ch] ?? ch).join('');
  if (o.ignoreSpaces) s = s.replace(/ /gu, '');
  return s;
}

/** Aniq ratsional son: float yo'q, tolerance chegarasi inklyuziv (BR-43). */
export interface Rational {
  n: bigint;
  d: bigint;
}

function decimal(s: string): Rational | null {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/u.exec(s);
  if (!m) return null;
  const frac = m[3] ?? '';
  const n = BigInt(`${m[2]}${frac}`) * (m[1] ? -1n : 1n);
  return { n, d: 10n ** BigInt(frac.length) };
}

/** `,` mingliklar ajratgichimi: `1,000.5` yoki `1,000,000` — ha; `12,5` — kasr vergul. */
function unthousand(s: string): string {
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/u.test(s) && (s.includes('.') || /,\d{3},/u.test(s))) {
    return s.replace(/,/gu, '');
  }
  return s.replace(',', '.');
}

/** Raqamli javob: `1 000`, `1'000`, `12,5`, `1,000.5`, `1/2`, `-3`. Parse qilinmasa null (noto'g'ri, xato emas). */
export function parseNumber(value: string | number): Rational | null {
  if (typeof value === 'number') return Number.isFinite(value) ? decimal(String(value)) : null;
  const s = value
    .normalize('NFKC')
    .trim()
    .replace(/[\s'’ʼ]/gu, '');
  const frac = /^(-?\d+)\/(\d+)$/u.exec(s);
  if (frac) {
    const d = BigInt(frac[2] ?? '0');
    return d === 0n ? null : { n: BigInt(frac[1] ?? '0'), d };
  }
  return decimal(unthousand(s));
}

const abs = (x: bigint) => (x < 0n ? -x : x);

/** |x − v| ≤ tol (yoki ≤ |v|·tolPct/100), hammasi aniq. */
export function numericMatch(
  x: Rational,
  v: Rational,
  tol: { abs?: Rational; pct?: Rational },
): boolean {
  // |x/xd − v/vd| = |x·vd − v·xd| / (xd·vd)
  const diffN = abs(x.n * v.d - v.n * x.d);
  const diffD = x.d * v.d;
  const limit =
    tol.abs ?? (tol.pct ? { n: abs(v.n) * tol.pct.n, d: v.d * tol.pct.d * 100n } : null);
  if (!limit) return diffN === 0n;
  return diffN * limit.d <= limit.n * diffD;
}
