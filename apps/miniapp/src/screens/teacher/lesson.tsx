import type { GradedKind, GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type AttendanceMark, EmptyState, SaveBar, Section, useHaptic } from '@lg/ui-tg';
import { Lock } from 'lucide-react';
import { type RefObject, useImperativeHandle, useRef, useState } from 'react';
import { gradeKey, type LessonGrades } from '../../data/grades-map.js';
import { addDays } from '../../data/time.js';
import { came, type Marks, type RosterStudent } from './attendance-marks.js';
import { LessonDates, type LessonDatesProps, type LessonGuard } from './lesson-dates.js';
import { countMarks, type LessonSaveResult } from './lesson-form.js';
import { LessonHeader, type LessonInfo } from './lesson-header.js';
import { Counts, LessonLinks, SummaryCard } from './lesson-parts.js';
import { LessonRow } from './lesson-row.js';
import { ReasonRow, ReasonSheet } from './reason-row.js';
import { StudentSheet } from './student-sheet.js';
import { type LessonForm, useLessonForm } from './use-lesson-form.js';

export interface LessonSaveInput {
  /** `null` — davomat o'zgarmagan (yoki qulflangan): faqat baho va izohlar yuboriladi. */
  marks: Marks | null;
  grades: GradeItemInput[];
  comments: LessonCommentItemInput[];
  /** Oʻtgan kun tuzatilganda yozilgan sabab (BR-30, ixtiyoriy). */
  reason?: string;
}

export interface LessonViewProps {
  lesson: LessonInfo;
  /** Bugungi kun (`YYYY-MM-DD`); dars kuni — `grades.date`. */
  today: string;
  students: readonly RosterStudent[];
  /** Avval saqlangan davomat (BR-30). */
  saved?: Marks;
  /** Davomatni o'zgartirib bo'lmaydi (BR-30) — sana tagida bitta qator. */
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
  /** Sana qatori (T-566). `dates.open` boshqa dars boʻlsa — u hali yuklanmoqda. */
  dates?: Omit<LessonDatesProps, 'today' | 'busy'>;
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
    <Counts marks={countMarks(f.marks, counted)} grades={graded.length} hint={!p.gradesLocked} />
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

/** Davomat yopiq yoki qachongacha tuzatsa boʻladi (BR-30) — sana qatori ostida. */
function WindowNote({ p }: { p: LessonViewProps }) {
  if (p.attendanceLocked)
    return (
      <p className="flex items-center gap-1.5 px-1 text-[15px] text-text-muted">
        <Lock className="size-4 shrink-0" aria-hidden />
        {p.attendanceLocked}
      </p>
    );
  if (!p.attendanceNote) return null;
  return <p className="px-1 text-[15px] text-text-muted">{p.attendanceNote}</p>;
}

function Roster({
  p,
  f,
  open,
  onMark,
  onOpen,
}: {
  p: LessonViewProps;
  f: LessonForm;
  open: string | null;
  onMark: (id: string, mark: AttendanceMark) => void;
  onOpen: (id: string) => void;
}) {
  return (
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
          onMark={(mark) => onMark(s.id, mark)}
          onOpen={() => onOpen(s.id)}
        />
      ))}
    </Section>
  );
}

/** Bitta kunning formasi. Kun almashsa yangidan ochiladi (`key`): belgi boshqa kunga oʻtib ketmaydi. */
function LessonBody({ guard, ...p }: LessonViewProps & { guard: RefObject<LessonGuard | null> }) {
  const f = useLessonForm(p);
  const [open, setOpen] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const h = useHaptic();
  useImperativeHandle(guard, () => ({ dirty: f.dirty, save: f.save }));
  const setMark = (id: string, mark: AttendanceMark) => {
    h.selection();
    f.setMark(id, mark);
  };
  if (p.students.length === 0)
    return <EmptyState title={t.attendance.empty} hint={t.attendance.emptyHint} />;
  return (
    <>
      {f.summary && <SummaryCard s={f.summary} />}
      <CountRow p={p} f={f} />
      <Roster p={p} f={f} open={open} onMark={setMark} onOpen={setOpen} />
      <LessonLinks onTest={p.onQuickTest} onResults={p.onResults} dirty={f.dirty} />
      {f.canSave && (
        <SaveBar
          loading={p.saving}
          onClick={() => void f.save()}
          above={
            f.corrected && (
              <ReasonRow
                value={f.reason}
                disabled={Boolean(p.saving)}
                onOpen={() => setWriting(true)}
              />
            )
          }
        >
          {f.saveLabel}
        </SaveBar>
      )}
      {writing && (
        <ReasonSheet value={f.reason} onChange={f.setReason} onClose={() => setWriting(false)} />
      )}
      <OpenSheet view={p} form={f} id={open} onMark={setMark} onClose={() => setOpen(null)} />
    </>
  );
}

/**
 * MT-02 Dars (FR-ATT-1/2, FR-GRD-1/2, BR-30/31/33/37): tepada guruhning dars kuni (T-566), ostida
 * bitta roʻyxat, undan bir marta oʻtiladi — ✓/✕ va yonida baho; ism bosilsa — izoh. Bitta «Saqlash».
 */
export function LessonView(p: LessonViewProps) {
  const guard = useRef<LessonGuard>(null);
  // Boshqa kun yuklanguncha eskisi joyida, bosilmaydi: sahifa sakramaydi.
  const leaving = p.dates !== undefined && p.dates.open.id !== p.lesson.id;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6 desk:px-0">
      <LessonHeader lesson={p.lesson} />
      {p.dates && (
        <LessonDates
          {...p.dates}
          today={p.today}
          busy={Boolean(p.saving)}
          {...(leaving ? {} : { guard })}
        />
      )}
      <div
        key={p.lesson.id}
        inert={leaving}
        aria-busy={leaving}
        className={`flex flex-col gap-3 transition-opacity ${leaving ? 'opacity-50' : ''}`}
      >
        <WindowNote p={p} />
        <LessonBody {...p} guard={guard} />
      </div>
    </main>
  );
}
