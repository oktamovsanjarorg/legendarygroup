import { describe, expect, it } from 'vitest';
import { buildJournal, type RawGroupData } from './journal.js';
import { buildAttention, buildOverview } from './overview.js';
import { attentionReasons, mergeSummaries, pct } from './summary.js';
import { buildTestReport, ranks, studentPart } from './test-report.js';

const L = (n: number) => ({
  id: `l${n}`,
  date: `2026-12-0${n}`,
  topic: n === 1 ? 'Present Simple' : null,
});

function raw(): RawGroupData {
  return {
    group: {
      id: 'g1',
      name: 'B1',
      courseName: 'Ingliz tili',
      teacherName: 'Ustoz A',
      scale: '0_5',
      kinds: ['homework', 'activity'],
    },
    teacherId: 't1',
    courseId: 'c1',
    lessons: [L(1), L(2), L(3), L(4)],
    enrollments: [
      { studentId: 's1', code: 10001, fullName: 'Ali', start: '2026-11-01', end: null },
      // Bobur 3-dekabrda qo'shildi: 1–2 darslar uniki emas.
      { studentId: 's2', code: 10002, fullName: 'Bobur', start: '2026-12-03', end: null },
    ],
    attendance: [
      { lessonId: 'l1', studentId: 's1', status: 'present', lateMinutes: null },
      { lessonId: 'l2', studentId: 's1', status: 'late', lateMinutes: 10 },
      { lessonId: 'l3', studentId: 's1', status: 'absent', lateMinutes: null },
      { lessonId: 'l4', studentId: 's1', status: 'present', lateMinutes: null },
      { lessonId: 'l3', studentId: 's2', status: 'present', lateMinutes: null },
      { lessonId: 'l4', studentId: 's2', status: 'absent', lateMinutes: null },
    ],
    grades: [
      { lessonId: 'l1', studentId: 's1', kind: 'homework', value: 5 },
      { lessonId: 'l2', studentId: 's1', kind: 'homework', value: 4 },
      { lessonId: 'l2', studentId: 's1', kind: 'activity', value: 5 },
      // l3 va l4 da uyga vazifa tekshirildi (Bobur l3 da oldi), Ali ikkalasida ham yo'q.
      { lessonId: 'l3', studentId: 's2', kind: 'homework', value: 3 },
      { lessonId: 'l4', studentId: 's2', kind: 'homework', value: 2 },
    ],
    tests: [
      {
        id: 'x1',
        title: 'Unit 1',
        date: '2026-12-02',
        maxScore: 50,
        results: [{ studentId: 's1', score: 40 }],
      },
      {
        id: 'x2',
        title: 'Unit 2',
        date: '2026-12-04',
        maxScore: 20,
        results: [{ studentId: 's2', score: 8 }],
      },
    ],
  };
}

const period = { from: '2026-12-01', to: '2026-12-31' };

describe('natijalar: guruh jurnali (T-211)', () => {
  const j = buildJournal(raw(), period);
  const [ali, bobur] = j.students;

  it('oʻquvchilar ism boʻyicha, guruhda boʻlmagan kun — null katak', () => {
    expect(j.students.map((s) => s.fullName)).toEqual(['Ali', 'Bobur']);
    expect(bobur!.cells[0]).toBeNull();
    expect(bobur!.cells[2]).toEqual({ att: 'present', lateMin: null, hw: 3, act: null });
    expect(ali!.cells[1]).toEqual({ att: 'late', lateMin: 10, hw: 4, act: 5 });
  });

  it('xulosa: davomat, uyga vazifa (topshirmagan), testlar', () => {
    expect(ali!.summary).toMatchObject({
      lessons: 4,
      present: 2,
      late: 1,
      absent: 1,
      attendancePct: 75,
    });
    expect(ali!.summary.homework).toEqual({ avg: 4.5, pct: 90, count: 2, missing: 2 });
    expect(ali!.summary.tests).toEqual({ avgPct: 80, count: 1, missed: 1 });
    expect(bobur!.summary).toMatchObject({ lessons: 2, attendancePct: 50 });
    // Bobur 2-dekabrdagi testda guruhda emas edi — «yozmagan» sanalmaydi.
    expect(bobur!.summary.tests).toEqual({ avgPct: 40, count: 1, missed: 0 });
    expect(ali!.scores).toEqual([40, null]);
  });

  it('jami foizlar vaznli', () => {
    expect(j.totals.lessons).toBe(4);
    expect(j.totals.attendancePct).toBe(pct(4, 6));
    expect(j.totals.homeworkPct).toBe(70);
  });

  it('eʼtibor: Ali — uyga vazifa, Bobur — davomat va test', () => {
    expect(attentionReasons(ali!.summary)).toEqual(['homework']);
    expect(attentionReasons(bobur!.summary)).toEqual(['attendance', 'tests']);
    const a = buildAttention([j], period);
    expect(a.rows.map((r) => r.fullName)).toEqual(['Bobur', 'Ali']);
  });

  it('umumiy: ustoz boʻyicha bitta qator, jami ham shunday', () => {
    const o = buildOverview([{ journal: j, teacherId: 't1', courseId: 'c1' }], {
      by: 'teacher',
      ...period,
      total: 'Jami',
      noTeacher: '—',
    });
    expect(o.rows).toHaveLength(1);
    expect(o.rows[0]).toMatchObject({
      name: 'Ustoz A',
      groups: 1,
      students: 2,
      lessons: 4,
      attention: 2,
    });
    expect(o.total.attendancePct).toBe(o.rows[0]!.attendancePct);
  });

  it('oʻquvchi qismi: faqat oʻz darslari, testda oʻrin', () => {
    const part = studentPart(j, 's2', []);
    expect(part!.lessons.map((l) => l.date)).toEqual(['2026-12-03', '2026-12-04']);
    expect(part!.tests[1]).toMatchObject({ score: 8, pct: 40, rank: 1 });
    expect(studentPart(j, 'nobody', [])).toBeNull();
  });
});

describe('natijalar: jamlash va test', () => {
  it('turli shkalali guruhlar: oʻrtacha baho null, foiz vaznli', () => {
    const j = buildJournal(raw(), period);
    const m = mergeSummaries(j.students.map((s) => s.summary));
    expect(m.homework.avg).toBeNull();
    expect(m.homework.count).toBe(4);
    expect(m.attendancePct).toBe(j.totals.attendancePct);
  });

  it('oʻrin: teng ball — bir xil oʻrin (1, 2, 2, 4)', () => {
    expect(ranks([90, 80, 80, 70])).toEqual([1, 2, 2, 4]);
  });

  it('test hisoboti: boʻlimlar, yozmaganlar, mediana', () => {
    const r = buildTestReport({
      id: 'x',
      title: 'Mock',
      date: '2026-12-05',
      maxScore: 100,
      groupId: 'g1',
      groupName: 'B1',
      sections: [
        { name: 'Reading', maxScore: 50 },
        { name: 'Writing', maxScore: 50 },
      ],
      results: [
        {
          studentId: 's1',
          code: 1,
          fullName: 'Ali',
          score: 70,
          sections: [{ sectionName: 'Reading', score: 40 }],
        },
        { studentId: 's2', code: 2, fullName: 'Bobur', score: 90, sections: [] },
      ],
      enrolled: [
        { studentId: 's1', code: 1, fullName: 'Ali' },
        { studentId: 's2', code: 2, fullName: 'Bobur' },
        { studentId: 's3', code: 3, fullName: 'Vali' },
      ],
    });
    expect(r.rows.map((x) => [x.rank, x.fullName, x.pct])).toEqual([
      [1, 'Bobur', 90],
      [2, 'Ali', 70],
    ]);
    expect(r.rows[1]!.sections).toEqual([40, null]);
    expect(r.missing.map((x) => x.fullName)).toEqual(['Vali']);
    expect(r.stats).toEqual({ count: 2, avgPct: 80, medianPct: 80, maxPct: 90, minPct: 70 });
  });
});

describe('natijalar: savol-javob (T-319, BR-48)', () => {
  const r: RawGroupData = {
    ...raw(),
    orals: [
      {
        id: 'o1',
        topic: 'Past Simple',
        date: '2026-12-01',
        // Bobur hali guruhda emas — belgisi bo'lsa ham hisobga olinmaydi.
        marks: [
          { studentId: 's1', passed: true, note: null },
          { studentId: 's2', passed: true, note: null },
        ],
      },
      {
        id: 'o2',
        topic: 'Irregular verbs',
        date: '2026-12-04',
        marks: [{ studentId: 's1', passed: false, note: 'takrorlasin' }],
      },
    ],
  };
  const j = buildJournal(r, period);
  const [ali, bobur] = j.students;

  it("BR-48: o'tdi / belgilangan; qatnashmagan va guruhda bo'lmagan — hisobga olinmaydi", () => {
    expect(ali!.summary.oral).toEqual({ passed: 1, total: 2 });
    expect(bobur!.summary.oral).toEqual({ passed: 0, total: 0 });
    expect(bobur!.orals).toEqual([null, null]);
    expect(j.totals).toMatchObject({ oralPassed: 1, oralTotal: 2 });
  });

  it("BR-48: o'quvchi hisobotida mavzu, natija va izoh; jami xulosaga qo'shiladi", () => {
    const part = studentPart(j, 's1', []);
    expect(part!.orals).toEqual([
      { date: '2026-12-01', topic: 'Past Simple', passed: true, note: null },
      { date: '2026-12-04', topic: 'Irregular verbs', passed: false, note: 'takrorlasin' },
    ]);
    expect(mergeSummaries([ali!.summary, ali!.summary]).oral).toEqual({ passed: 2, total: 4 });
  });
});
