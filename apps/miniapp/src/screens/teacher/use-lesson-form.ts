import { useClosingConfirmation } from '@lg/ui-tg';
import { useMemo, useState } from 'react';
import {
  changedGrades,
  type CommentDrafts,
  draftComments,
  type GradeValues,
} from '../../data/grades-map.js';
import { came, initialMarks, isDirty, type Marks } from './attendance-marks.js';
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
  const attendance = !p.attendanceLocked && (isDirty(base, marks) || !p.saved);
  // Kelmagan oʻquvchiga baho ham, izoh ham yoʻq: sababini bot soʻraydi (BR-31a).
  const here = (x: { studentId: string }) => came(marks[x.studentId]);
  const grades = p.gradesLocked ? [] : changedGrades(p.grades.saved, values).filter(here);
  const comments = p.gradesLocked ? [] : draftComments(drafts).filter(here);
  return { attendance, grades, comments, n: grades.length + comments.length };
}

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
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const marks = useMemo<Marks>(() => ({ ...base, ...markEdits }), [base, markEdits]);
  const values = useMemo<GradeValues>(
    () => ({ ...p.grades.saved, ...gradeEdits }),
    [p.grades.saved, gradeEdits],
  );
  const q = pending({ p, base, marks, values, drafts });
  const graded = p.grades.kinds.length > 0 ? q.grades.length : null;
  const save = () =>
    void p
      .onSave({ marks: q.attendance ? marks : null, grades: q.grades, comments: q.comments })
      .then(
        (r) => {
          setDrafts({});
          const done = { grades: graded, comments: q.comments.length };
          setSummary(summarize(p.students, marks, done, r));
        },
        () => undefined,
      );
  // Saqlanmagan oʻzgarish: boshqa ekranga oʻtilsa yoʻqoladi.
  const dirty = q.n > 0 || (!p.attendanceLocked && isDirty(base, marks));
  useClosingConfirmation(dirty);
  return {
    marks,
    setMark: (id: string, mark: Marks[string]) => setMarkEdits((cur) => ({ ...cur, [id]: mark })),
    values,
    /** `undefined` — yozilgani oʻchirildi: saqlangan bahoga qaytadi. */
    setGrade: (key: string, value: number | undefined) =>
      setGradeEdits(({ [key]: _old, ...rest }) =>
        value === undefined ? rest : { ...rest, [key]: value },
      ),
    drafts,
    setText: (id: string, text: string) =>
      setDrafts((cur) => ({ ...cur, [id]: { text, visibility: 'guardian' } })),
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
    }),
  };
}

export type LessonForm = ReturnType<typeof useLessonForm>;
