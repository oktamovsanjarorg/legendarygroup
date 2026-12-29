import type { JournalResponse, StudentResultsResponse, TestResultsResponse } from '@lg/contracts';
import { scorePercent } from '../tests/score.js';
import { round1 } from './summary.js';

export interface RawTest {
  id: string;
  title: string;
  date: string;
  maxScore: number;
  /** Bir nechta guruhga yoki alohida oʻquvchilarga berilgan testda — `null` (T-535). */
  groupId: string | null;
  groupName: string;
  sections: readonly { name: string; maxScore: number }[];
  results: readonly {
    studentId: string;
    code: number;
    fullName: string;
    score: number;
    sections: readonly { sectionName: string; score: number }[];
  }[];
  /** Test oluvchilari (oddiy testda — test kuni guruhda bo'lganlar). */
  enrolled: readonly { studentId: string; code: number; fullName: string }[];
}

/** Musobaqa tartibi: teng ball — bir xil o'rin, keyingisi o'tkazib yuboriladi (1, 2, 2, 4). */
export function ranks(scores: readonly number[]): number[] {
  return scores.map((s) => scores.filter((x) => x > s).length + 1);
}

function median(xs: readonly number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return round1(s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2);
}

/** Bitta test natijalari (T-211): o'rin, foiz, bo'limlar, yozmaganlar, statistika. */
export function buildTestReport(t: RawTest): TestResultsResponse {
  const sorted = [...t.results].sort(
    (a, b) => b.score - a.score || a.fullName.localeCompare(b.fullName, 'uz'),
  );
  const r = ranks(sorted.map((x) => x.score));
  const rows = sorted.map((x, i) => ({
    rank: r[i] ?? i + 1,
    studentId: x.studentId,
    code: x.code,
    fullName: x.fullName,
    score: x.score,
    pct: scorePercent(x.score, t.maxScore),
    sections: t.sections.map(
      (s) => x.sections.find((y) => y.sectionName === s.name)?.score ?? null,
    ),
  }));
  const done = new Set(t.results.map((x) => x.studentId));
  const pcts = rows.map((x) => x.pct);
  return {
    test: {
      id: t.id,
      title: t.title,
      date: t.date,
      maxScore: t.maxScore,
      groupId: t.groupId,
      groupName: t.groupName,
      sections: [...t.sections],
    },
    rows,
    missing: t.enrolled
      .filter((x) => !done.has(x.studentId))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'uz')),
    stats: {
      count: rows.length,
      avgPct: pcts.length ? round1(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null,
      medianPct: median(pcts),
      maxPct: pcts.length ? Math.max(...pcts) : null,
      minPct: pcts.length ? Math.min(...pcts) : null,
    },
  };
}

type GroupPart = StudentResultsResponse['groups'][number];

/** O'quvchi hisobotining bitta guruh qismi — shu guruh jurnalidan. */
export function studentPart(
  j: JournalResponse,
  studentId: string,
  comments: GroupPart['comments'],
): GroupPart | null {
  const row = j.students.find((s) => s.id === studentId);
  if (!row) return null;
  const lessons = j.lessons.flatMap((l, i) => {
    const cell = row.cells[i];
    return cell ? [{ date: l.date, topic: l.topic, cell }] : [];
  });
  const tests = j.tests.map((t, i) => {
    const score = row.scores[i] ?? null;
    const all = j.students.flatMap((s) => (s.scores[i] == null ? [] : [s.scores[i] as number]));
    return {
      ...t,
      score,
      pct: score === null ? null : scorePercent(score, t.maxScore),
      rank: score === null ? null : all.filter((x) => x > score).length + 1,
    };
  });
  const orals = j.orals.flatMap((o, i) => {
    const m = row.orals[i];
    return m ? [{ date: o.date, topic: o.topic, ...m }] : [];
  });
  return { group: j.group, lessons, tests, comments, orals, summary: row.summary };
}
