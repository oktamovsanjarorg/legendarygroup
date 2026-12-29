import type { RaschStudentView, TestRaschView } from '@lg/contracts';
import {
  LEGACY_RASCH_MIN_ATTEMPTS,
  legacyRaschScores,
  levelOf,
  type Mark,
  type QuestionState,
  RASCH_MIN_SAMPLE,
  RASCH_SUBJECTS,
  raschScores,
  type SubjectMatch,
} from '@lg/domain';

export interface RaschRow {
  studentId: string;
  studentName: string | null;
  /** Topshirgandagi ball (BR-53); hali saqlanmagan boʻlsa — null. */
  raschScore: number | null;
  row: Mark[];
}

/** Saqlangan natijadan savol holatlari → 1/0 qator (bekor qilingan — to'g'ri; bo'sh — noto'g'ri). */
export function toRow(result: unknown, count: number): Mark[] | null {
  const per = (result as { perQuestion?: { q: number; state: QuestionState }[] } | null)
    ?.perQuestion;
  if (!Array.isArray(per)) return null;
  const row: Mark[] = Array.from({ length: count }, () => 0);
  for (const p of per)
    if (p.q >= 1 && p.q <= count)
      row[p.q - 1] = p.state === 'correct' || p.state === 'void' ? 1 : 0;
  return row;
}

type View = Omit<TestRaschView, 'testId'>;

const listed = (rows: readonly RaschRow[], scores: readonly number[]): RaschStudentView[] =>
  rows.map((r, i) => {
    const standardScore = scores[i] ?? 0;
    return {
      studentId: r.studentId,
      studentName: r.studentName,
      standardScore,
      level: levelOf(standardScore),
    };
  });

const empty = (attempts: number): View => ({
  state: 'ok',
  legacy: false,
  attempts,
  ready: false,
  needed: 1,
  preliminary: false,
  calibrateAt: RASCH_MIN_SAMPLE,
  testPartOnly: false,
  students: [],
});

/** T-541 gacha tugagan test: oʻsha paytdagi hisob va shartlar. */
export function legacyView(rows: readonly RaschRow[]): View {
  const out = legacyRaschScores(rows.map((r) => r.row));
  const base = { ...empty(rows.length), legacy: true, needed: LEGACY_RASCH_MIN_ATTEMPTS };
  return out ? { ...base, ready: true, students: listed(rows, out.standardScore) } : base;
}

/** BR-53: birinchi topshiruvchidan ball; saqlangan balldan past emas. Fan nomaʼlum boʻlsa hisoblanmaydi. */
export function currentView(rows: readonly RaschRow[], subject: SubjectMatch): View {
  const base = empty(rows.length);
  if (subject === null) return { ...base, state: 'no_subject' };
  if (subject === 'off') return { ...base, state: 'not_applicable' };
  const rules = RASCH_SUBJECTS[subject];
  const testPartOnly = rules.written;
  if (rows.length === 0) return { ...base, testPartOnly };
  const { score, calibrated } = raschScores(
    rows.map((r) => r.row),
    rules.scale,
  );
  const kept = score.map((s, i) => Math.max(s, rows[i]?.raschScore ?? 0));
  return {
    ...base,
    ready: true,
    preliminary: !calibrated,
    testPartOnly,
    students: listed(rows, kept),
  };
}
