import type {
  AttentionResponse,
  JournalResponse,
  OverviewBy,
  OverviewResponse,
  OverviewRow,
} from '@lg/contracts';
import { attentionReasons, mergeSummaries } from './summary.js';

export interface OverviewInput {
  journal: JournalResponse;
  teacherId: string | null;
  courseId: string;
}

function rowOf(
  id: string,
  name: string,
  hint: string | null,
  items: readonly OverviewInput[],
): OverviewRow {
  const rows = items.flatMap((x) => x.journal.students);
  const s = mergeSummaries(rows.map((r) => r.summary));
  return {
    id,
    name,
    hint,
    groups: items.length,
    students: new Set(rows.map((r) => r.id)).size,
    lessons: items.reduce((a, x) => a + x.journal.totals.lessons, 0),
    attendancePct: s.attendancePct,
    homeworkPct: s.homework.pct,
    homeworkMissing: s.homework.missing,
    activityPct: s.activity.pct,
    testPct: s.tests.avgPct,
    attention: rows.filter((r) => attentionReasons(r.summary).length > 0).length,
  };
}

const keyOf = (x: OverviewInput, by: OverviewBy): string => {
  if (by === 'group') return x.journal.group.id;
  return by === 'course' ? x.courseId : (x.teacherId ?? '');
};

function nameOf(x: OverviewInput, by: OverviewBy, noTeacher: string) {
  const g = x.journal.group;
  if (by === 'group') return { name: g.name, hint: g.teacherName };
  if (by === 'course') return { name: g.courseName, hint: null };
  return { name: g.teacherName ?? noTeacher, hint: null };
}

/**
 * Umumiy ko'rinish (T-211): guruhlar / ustozlar / kurslar kesimida. Foizlar vaznli (har baho,
 * har dars, har test bir xil og'irlikda) — kichik guruh katta guruhni «bosib» ketmaydi.
 */
export function buildOverview(
  items: readonly OverviewInput[],
  q: { by: OverviewBy; from: string; to: string; total: string; noTeacher: string },
): OverviewResponse {
  const buckets = new Map<string, OverviewInput[]>();
  for (const x of items) buckets.set(keyOf(x, q.by), [...(buckets.get(keyOf(x, q.by)) ?? []), x]);
  const rows = [...buckets.entries()].map(([id, list]) => {
    const first = list[0];
    const { name, hint } = first ? nameOf(first, q.by, q.noTeacher) : { name: '', hint: null };
    return rowOf(id, name, hint, list);
  });
  rows.sort((a, b) => a.name.localeCompare(b.name, 'uz'));
  return { by: q.by, from: q.from, to: q.to, rows, total: rowOf('total', q.total, null, items) };
}

/** E'tibor talab qiladiganlar: har guruhdagi har o'quvchi alohida (sababi guruhga bog'liq). */
export function buildAttention(
  journals: readonly JournalResponse[],
  period: { from: string; to: string },
): AttentionResponse {
  const rows = journals.flatMap((j) =>
    j.students.flatMap((s) => {
      const reasons = attentionReasons(s.summary);
      if (reasons.length === 0) return [];
      return [
        {
          studentId: s.id,
          code: s.code,
          fullName: s.fullName,
          groupId: j.group.id,
          groupName: j.group.name,
          teacherName: j.group.teacherName,
          reasons,
          summary: s.summary,
        },
      ];
    }),
  );
  // Sabablari ko'p va davomati past bo'lgan — tepada.
  rows.sort(
    (a, b) =>
      b.reasons.length - a.reasons.length ||
      (a.summary.attendancePct ?? 101) - (b.summary.attendancePct ?? 101) ||
      a.fullName.localeCompare(b.fullName, 'uz'),
  );
  return { ...period, rows };
}
