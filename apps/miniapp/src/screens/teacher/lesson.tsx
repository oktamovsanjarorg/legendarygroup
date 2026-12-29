import type { GradedKind, GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type AttendanceMark, EmptyState, SaveBar, Section, useHaptic } from '@lg/ui-tg';
import { useState } from 'react';
import { gradeKey, type LessonGrades } from '../../data/grades-map.js';
import { addDays } from '../../data/time.js';
import { came, type Marks, type RosterStudent } from './attendance-marks.js';
import { countMarks, type LessonSaveResult } from './lesson-form.js';
import { LessonHeader, type LessonInfo } from './lesson-header.js';
import { Counts, LessonLinks, SummaryCard } from './lesson-parts.js';
import { LessonRow } from './lesson-row.js';
import { ReasonBlock, type ReasonInput } from './reason-block.js';
import { StudentSheet } from './student-sheet.js';
import { type LessonForm, useLessonForm } from './use-lesson-form.js';

export interface LessonSaveInput {
  /** `null` — davomat o'zgarmagan (yoki qulflangan): faqat baho va izohlar yuboriladi. */
  marks: Marks | null;
  grades: GradeItemInput[];
  comments: LessonCommentItemInput[];
}

export interface LessonViewProps {
  lesson: LessonInfo;
  /** Bugungi kun (`YYYY-MM-DD`); dars kuni — `grades.date`. */
  today: string;
  students: readonly RosterStudent[];
  /** Avval saqlangan davomat (BR-30). */
  saved?: Marks;
  /** Davomatni o'zgartirib bo'lmaydi (BR-30) — guruh nomi tagida bitta qator. */
  attendanceLocked?: string;
  /** BR-30: o'tgan dars hali ochiq — qachongacha tuzatsa bo'ladi. */
  attendanceNote?: string;
  /** Baho va izohlar; `kinds` boʻsh — baholash yoqilmagan, izoh baribir yoziladi. */
  grades: LessonGrades;
  /** BR-37: ustoz hali boʻlmagan darsga baho qoʻymaydi (oʻtganida muddat yoʻq). */
  gradesLocked?: boolean;
  saving?: boolean;
  onSave: (input: LessonSaveInput) => Promise<LessonSaveResult>;
  /** T-312: tezkor test (faqat asosiy ustoz; o'rinbosarga berilmaydi). */
  onQuickTest?: () => void;
  /** Guruh jurnali — natijalar PDF/Excel (ruxsat boʻlmasa berilmaydi). */
  onResults?: () => void;
  /** Xodim, o'tgan kun (BR-30): sabab ixtiyoriy. */
  reason?: ReasonInput;
}

/** Roʻyxatdan bir marta oʻtiladi: bitta baho — «Uy vazifasi» (guruhda yoqilmagan boʻlsa — bori). */
const oneKind = (g: LessonGrades): GradedKind | undefined =>
  g.kinds.includes('homework') ? 'homework' : g.kinds[0];

/** Sanoq: yopiq darsda belgisi yoʻqlar sanalmaydi. */
function CountRow({ p, f }: { p: LessonViewProps; f: LessonForm }) {
  const kind = oneKind(p.grades);
  const counted = p.attendanceLocked
    ? new Set(p.students.filter((s) => p.saved?.[s.id] ?? s.preExcused).map((s) => s.id))
    : null;
  const graded = p.students.filter(
    (s) => kind && came(f.marks[s.id]) && f.values[gradeKey(s.id, kind)] !== undefined,
  );
  // Hali boʻlmagan dars: sanaydigan narsa yoʻq.
  if (counted?.size === 0 && graded.length === 0) return null;
  return (
    <Counts
      marks={countMarks(f.marks, counted)}
      grades={kind ? graded.length : null}
      hint={!p.gradesLocked}
    />
  );
}

/** Ism bosilgandagi oyna: izoh va «Kechikdi». */
function OpenSheet(p: {
  view: LessonViewProps;
  form: LessonForm;
  id: string | null;
  onMark: (id: string, mark: AttendanceMark) => void;
  onClose: () => void;
}) {
  const { view, form: f } = p;
  const student = view.students.find((s) => s.id === p.id);
  if (!student) return null;
  const { id } = student;
  return (
    <StudentSheet
      student={student}
      mark={f.marks[id] ?? { kind: 'present' }}
      text={f.drafts[id]?.text ?? ''}
      onText={(text) => f.setText(id, text)}
      onMark={view.attendanceLocked ? null : (m) => p.onMark(id, m)}
      old={view.grades.date < addDays(view.today, -1)}
      onClose={p.onClose}
    />
  );
}

/**
 * MT-02 Dars (FR-ATT-1/2, FR-GRD-1/2, BR-30/31/33/37): bitta roʻyxat, undan bir marta oʻtiladi —
 * ✓/✕ va yonida baho; ism bosilsa — izoh. Bitta «Saqlash», keyin xulosa (egasi, 2026-12-29).
 */
export function LessonView(p: LessonViewProps) {
  const f = useLessonForm(p);
  const [open, setOpen] = useState<string | null>(null);
  const h = useHaptic();
  const setMark = (id: string, mark: AttendanceMark) => {
    h.selection();
    f.setMark(id, mark);
  };
  const empty = p.students.length === 0;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6 desk:px-0">
      <LessonHeader
        lesson={p.lesson}
        date={p.grades.date}
        today={p.today}
        locked={p.attendanceLocked}
      />
      {f.summary && <SummaryCard s={f.summary} />}
      {p.attendanceNote && (
        <p className="rounded-2xl bg-primary/10 p-3 text-sm text-primary">{p.attendanceNote}</p>
      )}
      {!p.attendanceLocked && <ReasonBlock reason={p.reason} />}
      {empty && <EmptyState title={t.attendance.empty} hint={t.attendance.emptyHint} />}
      {!empty && <CountRow p={p} f={f} />}
      {!empty && (
        <Section columns>
          {p.students.map((s) => (
            <LessonRow
              key={s.id}
              student={s}
              form={f}
              saved={p.saved?.[s.id]}
              grades={p.grades}
              kind={oneKind(p.grades)}
              busy={Boolean(p.saving)}
              markLocked={Boolean(p.attendanceLocked)}
              gradeLocked={Boolean(p.gradesLocked)}
              active={open === s.id}
              onMark={(mark) => setMark(s.id, mark)}
              onOpen={() => setOpen(s.id)}
            />
          ))}
        </Section>
      )}
      {!empty && <LessonLinks onTest={p.onQuickTest} onResults={p.onResults} dirty={f.dirty} />}
      {!empty && f.canSave && (
        <SaveBar loading={p.saving} onClick={f.save}>
          {f.saveLabel}
        </SaveBar>
      )}
      <OpenSheet view={p} form={f} id={open} onMark={setMark} onClose={() => setOpen(null)} />
    </main>
  );
}
