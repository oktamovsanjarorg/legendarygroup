import { useClosingConfirmation } from '@lg/ui-tg';
import { useMemo, useState } from 'react';
import {
  changedGrades,
  type CommentDrafts,
  draftComments,
  type GradeValues,
} from '../../data/grades-map.js';
import { came, changedCount, initialMarks, type Marks } from './attendance-marks.js';
import type { LessonViewProps } from './lesson.js';
import { type LessonSummary, saveText, summarize } from './lesson-form.js';

/** Nima saqlanadi: davomat (o'zgargan yoki hali saqlanmagan, qulflanmagan), baholar va izohlar. */
function pending(o: {
  p: LessonViewProps;
  base: Marks;
  marks: Marks;
  values: GradeValues;
  drafts: CommentDrafts;
}) {
  const { p, base, marks, values, drafts } = o;
  const changed = p.attendanceLocked ? 0 : changedCount(base, marks);
  const attendance = !p.attendanceLocked && (changed > 0 || !p.saved);
  // BR-30: saqlangan oʻtgan kun tuzatilyapti — sabab yozish mumkin.
  const corrected = p.saved && p.grades.date < p.today ? changed : 0;
  // Kelmagan oʻquvchiga baho ham, izoh ham yoʻq: sababini bot soʻraydi (BR-31a).
  const here = (x: { studentId: string }) => came(marks[x.studentId]);
  const grades = p.gradesLocked ? [] : changedGrades(p.grades.saved, values).filter(here);
  const comments = p.gradesLocked ? [] : draftComments(drafts).filter(here);
  return { attendance, changed, corrected, grades, comments, n: grades.length + comments.length };
}

/** `undefined` — yozilgani oʻchirildi: saqlangan bahoga qaytadi. */
const withGrade =
  (key: string, value: number | undefined) =>
  ({ [key]: _old, ...rest }: GradeValues): GradeValues =>
    value === undefined ? rest : { ...rest, [key]: value };

/**
 * Davomat, baholar va izohlar — bitta forma, bitta «Saqlash» (T-217). Holatda faqat ustoz
 * **oʻzgartirgani** turadi, qolgani doim serverdan: keshdagi eski dars ochilib, keyin yangisi
 * kelsa, saqlash boshqa oʻquvchining belgisini eskisiga qaytarmaydi.
 */
export function useLessonForm(p: LessonViewProps) {
  const base = useMemo(() => initialMarks(p.students, p.saved), [p.students, p.saved]);
  const [markEdits, setMarkEdits] = useState<Marks>({});
  const [gradeEdits, setGradeEdits] = useState<GradeValues>({});
  const [drafts, setDrafts] = useState<CommentDrafts>({});
  const [reason, setReason] = useState('');
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const marks = useMemo<Marks>(() => ({ ...base, ...markEdits }), [base, markEdits]);
  const values = useMemo<GradeValues>(
    () => ({ ...p.grades.saved, ...gradeEdits }),
    [p.grades.saved, gradeEdits],
  );
  const q = pending({ p, base, marks, values, drafts });
  const graded = p.grades.kinds.length > 0 ? q.grades.length : null;
  /** `false` — saqlanmadi: xatosi sahifa tepasida, yozilgani joyida qoladi. */
  const save = () =>
    p
      .onSave({
        marks: q.attendance ? marks : null,
        grades: q.grades,
        comments: q.comments,
        ...(q.corrected > 0 && reason.trim() ? { reason: reason.trim() } : {}),
      })
      .then(
        (r) => {
          setDrafts({});
          setReason('');
          const done = { grades: graded, comments: q.comments.length };
          setSummary(summarize(p.students, marks, done, r));
          return true;
        },
        () => false,
      );
  // Saqlanmagan oʻzgarish: boshqa ekranga oʻtilsa yoʻqoladi.
  const dirty = q.n > 0 || q.changed > 0;
  useClosingConfirmation(dirty);
  return {
    marks,
    setMark: (id: string, mark: Marks[string]) => setMarkEdits((cur) => ({ ...cur, [id]: mark })),
    values,
    setGrade: (key: string, value: number | undefined) => setGradeEdits(withGrade(key, value)),
    drafts,
    setText: (id: string, text: string) =>
      setDrafts((cur) => ({ ...cur, [id]: { text, visibility: 'guardian' } })),
    /** Oʻtgan kun tuzatilyapti (BR-30); boshqa paytda sabab soʻralmaydi. */
    corrected: q.corrected > 0,
    reason,
    setReason,
    summary,
    dirty,
    save,
    canSave: q.attendance || q.n > 0,
    saveLabel: saveText({
      attendance: q.attendance,
      marks,
      total: p.students.length,
      grades: q.grades.length,
      comments: q.comments.length,
      changes: q.corrected,
    }),
  };
}

export type LessonForm = ReturnType<typeof useLessonForm>;
