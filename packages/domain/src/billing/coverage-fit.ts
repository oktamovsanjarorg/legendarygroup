import { addDaysYmd, coverageUntil } from './coverage.js';

/**
 * T-527 (BR-40): xodim qo'lda yozgan muddat summaga mosmi.
 * - `ok` — mos (oylar uzunligi farqi, ±3 kun, hisobga olinmaydi);
 * - `short` — pul ko'proqqa yetadi, `long` — yozilgan muddat pulidan uzun: ogohlantirish;
 * - `impossible` — aniq xato (bir oylik pulga bir yil): saqlanmaydi.
 */
export type CoverageVerdict = 'ok' | 'short' | 'long' | 'impossible';

export interface CoverageFitInput {
  from: string;
  until: string;
  amount: bigint;
  /** Barcha faol guruhlar narxi (chegirma bilan); `0n` — noma'lum. */
  monthlyPrice: bigint;
  /** Eng arzon faol guruh narxi: faqat shu guruhga oldindan to'lash xato emas. */
  lowestPrice: bigint;
  /** Server taklifi (`coverageWithDebt`): proporsional birinchi oy, kredit va qarz hisobga olingan. */
  suggestedUntil: string | null;
  /** Taklif boshlanishi: undan oldingi oydan yozilgan muddatga taklif oxiri asos bo'lolmaydi. */
  suggestedFrom: string;
}

export interface CoverageFit {
  verdict: CoverageVerdict;
  /** Summa yetadigan oxirgi kun; `null` — bir kunga ham yetmaydi yoki narx noma'lum. */
  enoughUntil: string | null;
}

/** Oylar 28–31 kun: shu farq xato emas. */
const SLACK_DAYS = 3;
/** Ikki oydan ko'p oshsa (ikki oyga qisman to'lov rad etilmaydi) va muddat pul yetadiganidan 2 baravardan uzun bo'lsa — aniq xato. */
const MAX_OVER_DAYS = 62;
const DAY_MS = 86_400_000;

/** `a`dan `b`gacha kunlar (`b` keyin — musbat). */
const daysFrom = (a: string, b: string): number =>
  (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS;

const latest = (...xs: (string | null)[]): string | null =>
  xs.reduce((a, b) => (a === null || (b !== null && b > a) ? b : a), null);

function isImpossible(p: CoverageFitInput, enough: string | null): boolean {
  const cheapest = coverageUntil({ from: p.from, amount: p.amount, monthlyPrice: p.lowestPrice });
  // Bir kunga ham yetmasa — `from`dan bir kun oldin (0 kun)
  const top = latest(enough, cheapest, addDaysYmd(p.from, -1)) as string;
  const covered = daysFrom(p.from, top) + 1;
  const written = daysFrom(p.from, p.until) + 1;
  return daysFrom(top, p.until) > MAX_OVER_DAYS && written > covered * 2;
}

/** Qo'lda yozilgan `from`–`until` muddatini summa bilan solishtiradi (pul taqsimotiga tegmaydi). */
export function coverageFit(p: CoverageFitInput): CoverageFit {
  const own = coverageUntil({ from: p.from, amount: p.amount, monthlyPrice: p.monthlyPrice });
  // Narx noma'lum (guruh to'xtatilgan): qarzdan ortgan pulni o'lchab bo'lmaydi
  if (p.monthlyPrice <= 0n) return { verdict: 'ok', enoughUntil: null };
  const suggested = p.from.slice(0, 7) >= p.suggestedFrom.slice(0, 7) ? p.suggestedUntil : null;
  const enough = latest(own, suggested);
  const enoughUntil = enough !== null && enough >= p.from ? enough : null;
  if (isImpossible(p, enough)) return { verdict: 'impossible', enoughUntil };
  const over = daysFrom(enoughUntil ?? addDaysYmd(p.from, -1), p.until);
  if (over > SLACK_DAYS) return { verdict: 'long', enoughUntil };
  const least = [own, suggested].filter((x) => x !== null).sort()[0];
  const isShort = least !== undefined && daysFrom(p.until, least) > SLACK_DAYS;
  return { verdict: isShort ? 'short' : 'ok', enoughUntil };
}
