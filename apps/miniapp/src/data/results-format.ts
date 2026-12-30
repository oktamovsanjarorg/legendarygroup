import {
  ATTENTION_RULES,
  type AttentionReason,
  type JournalMark,
  RESULTS_TONES,
  type ResultsSummary,
  type ResultsToneKind,
} from '@lg/contracts';
import { capitalize, monthName, monthShort, resultsMessages as t } from '@lg/i18n';
import type { Span } from './results.js';
import { shiftPeriod } from './staff-finance.js';

/**
 * Davr nomi sarlavha yonida: «26-dek», «Dekabr», «Okt–dek»; joriy yildan tashqarisi — yili bilan
 * («Dekabr 2025», «Mar 2025 – fev 2026»).
 */
export function spanLabel(span: Span, v: { period: string; current: string; day: string }): string {
  const year = v.current.slice(0, 4);
  const tail = (ym: string) => (ym.startsWith(year) ? '' : ` ${ym.slice(0, 4)}`);
  if (span === 0) return `${Number(v.day.slice(8))}-${monthShort(v.day)}${tail(v.day)}`;
  if (span === 1) return `${capitalize(monthName(v.period))}${tail(v.period)}`;
  const first = shiftPeriod(v.period, -(span - 1));
  const [a, b] = [capitalize(monthShort(first)), monthShort(v.period)];
  return first.slice(0, 4) === v.period.slice(0, 4)
    ? `${a}–${b}${tail(v.period)}`
    : `${a} ${first.slice(0, 4)} – ${b} ${v.period.slice(0, 4)}`;
}

/** Davomati yuqorisidan pastiga; maʼlumoti yoʻgʻi — oxirida. */
export const byAttendance = <R extends { attendancePct: number | null }>(rows: readonly R[]): R[] =>
  [...rows].sort((a, b) => (b.attendancePct ?? -1) - (a.attendancePct ?? -1));

/** «Natijalar» ekranlari uchun matn va rang (T-214) — fayldagi bilan bir xil qoida. */

/** O'nlik vergul bilan: `4.5` → «4,5». */
export const decimalText = (n: number): string =>
  n.toFixed(1).replace(/\.0$/, '').replace('.', ',');

export const pctText = (v: number | null): string => (v === null ? '—' : `${decimalText(v)}%`);

export type Tone = 'default' | 'success' | 'warning' | 'danger';

/** Rang — fayldagi bilan bir xil chegaralar (`RESULTS_TONES`): yashil / sariq / qizil. */
export function pctTone(v: number | null, kind: ResultsToneKind = 'score'): Tone {
  if (v === null) return 'default';
  const r = RESULTS_TONES[kind];
  return v >= r.good ? 'success' : v >= r.warn ? 'warning' : 'danger';
}

export const attendanceTone = (v: number | null): Tone => pctTone(v, 'attendance');
export const testTone = (v: number | null): Tone => pctTone(v, 'tests');

/** Topshirilmagan uyga vazifa: qoidadagi songa yetsa — qizil. */
export const missingTone = (n: number): Tone =>
  n >= ATTENTION_RULES.homeworkMissing ? 'danger' : n > 0 ? 'warning' : 'default';

export const fill = (text: string, v: Record<string, string | number>): string =>
  Object.entries(v).reduce((s, [k, x]) => s.replace(`{${k}}`, String(x)), text);

export const reasonsText = (rs: readonly AttentionReason[]): string =>
  rs.map((r) => t.reasons[r]).join(' · ');

/** Dars baholari: «5 (4)» — uyga vazifa, qavsda faollik; davomati — dumaloq belgi (`MarkDot`). */
export const gradesText = (c: JournalMark): string =>
  [c.hw === null ? null : String(c.hw), c.act === null ? null : `(${c.act})`]
    .filter(Boolean)
    .join(' ');

/** E'tibor sabablari — serverdagi qoida bilan bir xil manba (`ATTENTION_RULES`). */
export function attentionReasons(s: ResultsSummary): AttentionReason[] {
  const out: AttentionReason[] = [];
  if (s.attendancePct !== null && s.attendancePct < ATTENTION_RULES.attendancePct)
    out.push('attendance');
  if (s.homework.missing >= ATTENTION_RULES.homeworkMissing) out.push('homework');
  if (s.tests.avgPct !== null && s.tests.avgPct < ATTENTION_RULES.testPct) out.push('tests');
  return out;
}

const BAR_TONES = { success: 'green', warning: 'amber', danger: 'red', default: 'slate' } as const;

/** Test foizi chizigʻining rangi — «Natijalar»dagi bilan bir xil chegaralar. */
export const testBar = (v: number) => BAR_TONES[testTone(v)];
