import type { ParentDigestReport } from '@lg/contracts';
import { formatMoney, formatYmd, scoreText } from '@lg/i18n';
import { decimalText } from '../../common/export/export-doc.js';

/** Bitta xabarda koʻrsatiladigan testlar; qolgani — ilovada. */
const TESTS_SHOWN = 5;

/** T-319: savol-javob bo'lmasa — qator chiqmaydi (bo'sh satr). */
export const oralText = (r: ParentDigestReport): string =>
  r.oral && r.oral.total > 0 ? `${r.oral.passed}/${r.oral.total} oʻtdi` : '';

/** «11/12 dars (91,7%)». Davrda belgilangan dars bo'lmasa — `null`: qator chiqmaydi (100% emas). */
export const attendanceText = (r: ParentDigestReport): string | null =>
  r.attendanceRatePercent === null
    ? null
    : `${r.attendedLessons}/${r.totalLessons} dars (${decimalText(r.attendanceRatePercent)}%)`;

/** Oydagi hamma eʼlon qilingan test: bittasi — shu qatorda, koʻp boʻlsa — har biri alohida. */
export function testsText(r: ParentDigestReport): string | null {
  const rows = r.testResults.map(
    (t) => `${t.title} — ${scoreText(t.score)}/${scoreText(t.maxScore)}`,
  );
  if (rows.length <= 1) return rows[0] ?? null;
  const rest = rows.length - TESTS_SHOWN;
  return ['', ...rows.slice(0, TESTS_SHOWN).map((x) => `• ${x}`)]
    .concat(rest > 0 ? [`va yana ${rest} ta`] : [])
    .join('\n');
}

/**
 * Toʻlov holati. Muddati kelmagan hisob — «qarzdorlik» emas: ota-onaga summa va qachongacha
 * toʻlashi yoziladi (T-580).
 */
export function paymentText(p: NonNullable<ParentDigestReport['paymentStatus']>): string {
  const overdue = BigInt(p.overdueAmount);
  const upcoming = BigInt(p.debtAmount) - overdue;
  const next =
    upcoming > 0n && p.nextDueDate
      ? `${formatMoney(upcoming)}, ${formatYmd(p.nextDueDate)} gacha`
      : null;
  if (overdue > 0n)
    return `⚠️ Qarzdorlik: ${formatMoney(overdue)}${next ? `. Navbatdagi toʻlov: ${next}` : ''}`;
  return next ? `⏳ ${next}` : '✅ Toʻlangan';
}

/**
 * Bola haqida aytadigan narsa bormi (dars, baho, test, izoh) — boʻlmasa haftalik ham, oylik ham
 * yuborilmaydi: faqat toʻlov qolgan «xulosa» ketmaydi (T-580).
 */
export const hasDigestContent = (r: ParentDigestReport): boolean =>
  r.totalLessons > 0 ||
  Boolean(r.averageGrade) ||
  Boolean(r.activityGrade) ||
  oralText(r) !== '' ||
  r.testResults.length > 0 ||
  r.comments.length > 0;
