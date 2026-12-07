import { miniappMessages as t } from '@lg/i18n';
import { cameCount, type Marks, type RosterStudent } from './attendance-marks.js';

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
}

/** MainButton matni: davomat saqlanadigan bo'lsa — keldi soni, baho bo'lsa — baho soni. */
export function saveText(o: {
  attendance: boolean;
  marks: Marks;
  total: number;
  grades: number;
}): string {
  const present = String(cameCount(o.marks));
  if (!o.attendance) return l.saveGrades.replace('{n}', String(o.grades));
  const base = o.grades > 0 ? l.saveWithGrades.replace('{n}', String(o.grades)) : l.save;
  return base.replace('{present}', present).replace('{total}', String(o.total));
}

export function summarize(
  students: readonly RosterStudent[],
  marks: Marks,
  grades: number | null,
  result: LessonSaveResult,
): LessonSummary {
  return {
    ...result,
    present: cameCount(marks),
    total: students.length,
    absent: students.filter((s) => marks[s.id]?.kind === 'absent').map((s) => s.name),
    grades,
  };
}
