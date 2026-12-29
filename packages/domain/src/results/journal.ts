import type {
  AttendanceStatus,
  GradedKind,
  JournalCell,
  JournalResponse,
  ResultsGroupInfo,
} from '@lg/contracts';
import { scorePercent } from '../tests/score.js';
import { pct, summarize, weighted } from './summary.js';

/** Bitta guruhning davrdagi xom ma'lumoti (repository yig'adi). */
export interface RawGroupData {
  group: ResultsGroupInfo;
  teacherId: string | null;
  courseId: string;
  /** Bekor qilinmagan darslar, sana bo'yicha. */
  lessons: readonly { id: string; date: string; topic: string | null }[];
  /** A'zolik oynalari (bir o'quvchi qayta qo'shilgan bo'lsa — bir nechta). */
  enrollments: readonly {
    studentId: string;
    code: number;
    fullName: string;
    start: string;
    end: string | null;
  }[];
  attendance: readonly {
    lessonId: string;
    studentId: string;
    status: AttendanceStatus;
    lateMinutes: number | null;
  }[];
  grades: readonly { lessonId: string; studentId: string; kind: GradedKind; value: number }[];
  /** E'lon qilingan testlar, sana bo'yicha. */
  tests: readonly {
    id: string;
    title: string;
    date: string;
    maxScore: number;
    results: readonly { studentId: string; score: number }[];
  }[];
  /** T-319: savol-javoblar, sana bo'yicha; belgisi yo'q o'quvchi — qatnashmagan. */
  orals?: readonly {
    id: string;
    topic: string;
    date: string;
    marks: readonly { studentId: string; passed: boolean; note: string | null }[];
  }[];
}

type Student = { id: string; code: number; fullName: string; windows: [string, string | null][] };

function studentsOf(raw: RawGroupData): Student[] {
  const map = new Map<string, Student>();
  for (const e of raw.enrollments) {
    const s = map.get(e.studentId) ?? {
      id: e.studentId,
      code: e.code,
      fullName: e.fullName,
      windows: [],
    };
    s.windows.push([e.start, e.end]);
    map.set(e.studentId, s);
  }
  return [...map.values()].sort((a, b) => a.fullName.localeCompare(b.fullName, 'uz'));
}

const inWindow = (s: Student, date: string) =>
  s.windows.some(([from, to]) => from <= date && (to === null || date <= to));

const key = (lessonId: string, studentId: string) => `${lessonId}:${studentId}`;

function indexMarks(raw: RawGroupData) {
  const att = new Map(raw.attendance.map((a) => [key(a.lessonId, a.studentId), a]));
  const hw = new Map<string, number>();
  const act = new Map<string, number>();
  for (const g of raw.grades)
    (g.kind === 'homework' ? hw : act).set(key(g.lessonId, g.studentId), g.value);
  const hwChecked = new Set(raw.grades.filter((g) => g.kind === 'homework').map((g) => g.lessonId));
  return { att, hw, act, hwChecked };
}

type Marks = ReturnType<typeof indexMarks>;

function cellOf(m: Marks, lessonId: string, studentId: string): NonNullable<JournalCell> {
  const k = key(lessonId, studentId);
  const a = m.att.get(k);
  return {
    att: a?.status ?? null,
    lateMin: a?.lateMinutes ?? null,
    hw: m.hw.get(k) ?? null,
    act: m.act.get(k) ?? null,
  };
}

function studentRow(raw: RawGroupData, m: Marks, s: Student) {
  const cells: JournalCell[] = raw.lessons.map((l) =>
    inWindow(s, l.date) ? cellOf(m, l.id, s.id) : null,
  );
  const own = raw.lessons.flatMap((l, i) => {
    const c = cells[i];
    return c ? [{ lessonId: l.id, c }] : [];
  });
  const scoreOf = (t: RawGroupData['tests'][number]) =>
    t.results.find((r) => r.studentId === s.id)?.score ?? null;
  // Ochiq testga keyin qoʻshilgan oʻquvchi test kuni guruhda emas, lekin balli bor — hisobga kiradi (T-535).
  const tests = raw.tests.filter((t) => inWindow(s, t.date) || scoreOf(t) !== null);
  const orals = (raw.orals ?? []).map((o) => {
    if (!inWindow(s, o.date)) return null;
    const m = o.marks.find((x) => x.studentId === s.id);
    return m ? { passed: m.passed, note: m.note } : null;
  });
  const summary = summarize({
    scale: raw.group.scale,
    lessons: own.length,
    statuses: own.flatMap((x) => (x.c.att ? [x.c.att] : [])),
    homework: own.flatMap((x) => (x.c.hw === null ? [] : [x.c.hw])),
    homeworkMissing: own.filter((x) => m.hwChecked.has(x.lessonId) && x.c.hw === null).length,
    activity: own.flatMap((x) => (x.c.act === null ? [] : [x.c.act])),
    tests: tests.map((t) => {
      const sc = scoreOf(t);
      return sc === null ? null : scorePercent(sc, t.maxScore);
    }),
    oral: orals.flatMap((o) => (o ? [o.passed] : [])),
  });
  return {
    id: s.id,
    code: s.code,
    fullName: s.fullName,
    cells,
    scores: raw.tests.map(scoreOf),
    orals,
    summary,
  };
}

/** Guruh jurnali (T-211): o'quvchi × dars, testlar va xulosalar. */
export function buildJournal(
  raw: RawGroupData,
  period: { from: string; to: string },
): JournalResponse {
  const m = indexMarks(raw);
  const students = studentsOf(raw).map((s) => studentRow(raw, m, s));
  const sums = students.map((s) => s.summary);
  const sum = (f: (x: (typeof sums)[number]) => number) => sums.reduce((a, x) => a + f(x), 0);
  return {
    group: raw.group,
    ...period,
    lessons: raw.lessons.map((l) => ({ id: l.id, date: l.date, topic: l.topic })),
    tests: raw.tests.map((t) => ({ id: t.id, title: t.title, date: t.date, maxScore: t.maxScore })),
    orals: (raw.orals ?? []).map((o) => ({ id: o.id, date: o.date, topic: o.topic })),
    students,
    totals: {
      lessons: raw.lessons.length,
      attendancePct: pct(
        sum((x) => x.present + x.late),
        sum((x) => x.marked),
      ),
      homeworkPct: weighted(sums.map((x) => [x.homework.pct, x.homework.count])),
      activityPct: weighted(sums.map((x) => [x.activity.pct, x.activity.count])),
      testPct: weighted(sums.map((x) => [x.tests.avgPct, x.tests.count])),
      oralPassed: sum((x) => x.oral.passed),
      oralTotal: sum((x) => x.oral.total),
    },
  };
}
