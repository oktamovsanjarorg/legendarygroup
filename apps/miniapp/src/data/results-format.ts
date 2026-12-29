import {
  ATTENTION_RULES,
  type AttentionReason,
  type JournalMark,
  RESULTS_TONES,
  type ResultsSummary,
  type ResultsToneKind,
} from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';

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

/** Jurnal belgisi: «✓ 5 (4)» — davomat, uyga vazifa, qavsda faollik. */
export function markText(c: JournalMark): string {
  const parts: string[] = [];
  if (c.att) parts.push(t.marks[c.att]);
  if (c.hw !== null) parts.push(String(c.hw));
  if (c.act !== null) parts.push(`(${c.act})`);
  return parts.join(' ') || '—';
}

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
