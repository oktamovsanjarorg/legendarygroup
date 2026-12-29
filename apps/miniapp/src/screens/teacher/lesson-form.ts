import { miniappMessages as t } from '@lg/i18n';
import { came, cameCount, type Marks, type RosterStudent } from './attendance-marks.js';

const l = t.lesson;

/** Saqlash natijasi (sahifadan): onlayn — xabar vaqti (BR-31), oflayn — navbatda (FR-ATT-6). */
export interface LessonSaveResult {
  quietUntil: Date | null;
  offline: boolean;
}

/** Saqlangandan keyingi xulosa (T-217): ustoz nimaga erishganini darhol ko'radi. */
export interface LessonSummary extends LessonSaveResult {
  present: number;
  total: number;
  absent: readonly string[];
  /** Shu saqlashda qo'yilgan/o'zgargan baholar; `null` — baholash yoqilmagan. */
  grades: number | null;
  comments: number;
}

/** «Saqlash · 10/11 keldi, 2 baho, 1 izoh»: faqat saqlanadigani yoziladi. */
export function saveText(o: {
  attendance: boolean;
  marks: Marks;
  total: number;
  grades: number;
  comments: number;
}): string {
  const present = String(cameCount(o.marks));
  const parts = [
    o.attendance && l.came.replace('{present}', present).replace('{total}', String(o.total)),
    o.grades > 0 && l.partGrades.replace('{n}', String(o.grades)),
    o.comments > 0 && l.partComments.replace('{n}', String(o.comments)),
  ];
  return l.save.replace('{parts}', parts.filter(Boolean).join(', '));
}

/** Roʻyxat ustidagi sanoq. `counted` — faqat shu oʻquvchilar (yopiq darsda belgisi borlar). */
export function countMarks(marks: Marks, counted: ReadonlySet<string> | null) {
  const own = Object.entries(marks).flatMap(([id, m]) => (!counted || counted.has(id) ? [m] : []));
  const of = (kind: string) => own.filter((m) => m.kind === kind).length;
  return { came: own.filter(came).length, absent: of('absent'), excused: of('excused') };
}

export function summarize(
  students: readonly RosterStudent[],
  marks: Marks,
  saved: { grades: number | null; comments: number },
  result: LessonSaveResult,
): LessonSummary {
  return {
    ...result,
    present: cameCount(marks),
    total: students.length,
    absent: students.filter((s) => marks[s.id]?.kind === 'absent').map((s) => s.name),
    ...saved,
  };
}
