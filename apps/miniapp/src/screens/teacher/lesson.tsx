import type { GradedKind, GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  type AttendanceMark,
  EmptyState,
  Section,
  useClosingConfirmation,
  useHaptic,
  useMainButton,
} from '@lg/ui-tg';
import { useMemo, useState } from 'react';
import {
  changedGrades,
  type CommentDrafts,
  draftComments,
  type GradeValues,
  type LessonGrades,
} from '../../data/grades-map.js';
import { initialMarks, isDirty, type Marks, type RosterStudent } from './attendance-marks.js';
import { LessonHeader, type LessonInfo } from './lesson-header.js';
import { type LessonSaveResult, type LessonSummary, saveText, summarize } from './lesson-form.js';
import { KindPicker, Notices, QuickTestLink, ResultsLink } from './lesson-parts.js';
import { LessonRow, NO_GRADE } from './lesson-row.js';
import { LateSheet } from './late-sheet.js';
import { ReasonBlock, type ReasonInput } from './reason-block.js';

const l = t.lesson;

export interface LessonSaveInput {
  /** `null` — davomat o'zgarmagan (yoki qulflangan): faqat baholar yuboriladi. */
  marks: Marks | null;
  grades: GradeItemInput[];
  comments: LessonCommentItemInput[];
}

export interface LessonViewProps {
  lesson: LessonInfo;
  students: readonly RosterStudent[];
  /** Avval saqlangan davomat (BR-30). */
  saved?: Marks;
  /** Davomatni o'zgartirib bo'lmaydi (BR-30) — guruh nomi tagida bitta qator. */
  attendanceLocked?: string;
  /** BR-30: o'tgan dars hali ochiq — qachongacha tuzatsa bo'ladi. */
  attendanceNote?: string;
  /** `null` — guruhda baholash yoqilmagan. */
  grades: LessonGrades | null;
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

/** Nima saqlanadi: davomat (o'zgargan yoki hali saqlanmagan, qulflanmagan) va baholar/izohlar. */
function pending(o: {
  p: LessonViewProps;
  base: Marks;
  marks: Marks;
  values: GradeValues;
  drafts: CommentDrafts;
}) {
  const { p, base, marks, values, drafts } = o;
  const attendance = !p.attendanceLocked && (isDirty(base, marks) || !p.saved);
  const open = p.grades !== null && !p.gradesLocked;
  // Kelmagan oʻquvchiga baho ham, izoh ham yoʻq: sababini bot soʻraydi (BR-31a).
  const came = (id: string) => !NO_GRADE.has(marks[id]?.kind ?? 'present');
  const grades =
    open && p.grades ? changedGrades(p.grades.saved, values).filter((g) => came(g.studentId)) : [];
  const comments = open ? draftComments(drafts).filter((c) => came(c.studentId)) : [];
  return { attendance, grades, comments, n: grades.length + comments.length };
}

/** Davomat, baholar va izohlar — bitta forma, bitta MainButton (T-217). */
function useLessonForm(p: LessonViewProps) {
  const base = useMemo(() => initialMarks(p.students, p.saved), [p.students, p.saved]);
  const [marks, setMarks] = useState<Marks>(base);
  const [values, setValues] = useState<GradeValues>(p.grades?.saved ?? {});
  const [drafts, setDrafts] = useState<CommentDrafts>({});
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const q = pending({ p, base, marks, values, drafts });
  const save = () =>
    void p
      .onSave({ marks: q.attendance ? marks : null, grades: q.grades, comments: q.comments })
      .then(
        (r) => {
          setDrafts({});
          setSummary(summarize(p.students, marks, p.grades ? q.n : null, r));
        },
        () => undefined,
      );
  useClosingConfirmation((q.attendance && Boolean(p.saved)) || q.n > 0);
  useMainButton({
    text: saveText({ attendance: q.attendance, marks, total: p.students.length, grades: q.n }),
    onClick: save,
    loading: p.saving,
    visible: p.students.length > 0 && (q.attendance || q.n > 0),
  });
  // Saqlanmagan oʻzgarish: boshqa ekranga oʻtilsa yoʻqoladi.
  const dirty = q.n > 0 || (!p.attendanceLocked && isDirty(base, marks));
  return { marks, setMarks, values, setValues, drafts, setDrafts, summary, dirty };
}

const Empty = ({ lesson }: { lesson: LessonInfo }) => (
  <main className="flex flex-col gap-3 pb-6">
    <LessonHeader lesson={lesson} />
    <EmptyState title={t.attendance.empty} hint={t.attendance.emptyHint} />
  </main>
);

/**
 * MT-02 Dars (T-217, FR-ATT-1/2, FR-GRD-1/2, BR-30/31/33/37): davomat va baho bitta ro'yxatda,
 * bitta «Saqlash»; saqlangach — xulosa. Mezon: 20 kishi, 2 kelmagan — ≤ 4 teginish (11-ux §5).
 */
export function LessonView(p: LessonViewProps) {
  const f = useLessonForm(p);
  const [kind, setKind] = useState<GradedKind | undefined>(p.grades?.kinds[0]);
  const [sheetFor, setSheetFor] = useState<RosterStudent | null>(null);
  const h = useHaptic();
  const setMark = (id: string, mark: AttendanceMark) => {
    h.selection();
    f.setMarks((m) => ({ ...m, [id]: mark }));
  };
  if (p.students.length === 0) return <Empty lesson={p.lesson} />;
  const busy = Boolean(p.saving);
  return (
    <main className="flex flex-col gap-3 pb-6">
      <LessonHeader lesson={p.lesson} locked={p.attendanceLocked} />
      <Notices note={p.attendanceNote} summary={f.summary} />
      {!p.attendanceLocked && <ReasonBlock reason={p.reason} />}
      <QuickTestLink onClick={p.onQuickTest} />
      {p.grades && kind && <KindPicker kinds={p.grades.kinds} value={kind} onChange={setKind} />}
      <div className="px-1">
        <Section footer={p.attendanceLocked ? undefined : l.hint}>
          {p.students.map((s) => (
            <LessonRow
              key={s.id}
              student={s}
              form={f}
              saved={p.saved?.[s.id]}
              grades={p.grades}
              kind={kind}
              markDisabled={busy}
              markLocked={Boolean(p.attendanceLocked)}
              gradeDisabled={busy || Boolean(p.gradesLocked)}
              onMark={(mark) => setMark(s.id, mark)}
              onMinutes={() => setSheetFor(s)}
              onPick={h.selection}
            />
          ))}
        </Section>
      </div>
      <ResultsLink onClick={p.onResults} dirty={f.dirty} />
      <LateSheet
        name={sheetFor?.name ?? null}
        onClose={() => setSheetFor(null)}
        onPick={(minutes) => {
          if (sheetFor) setMark(sheetFor.id, { kind: 'late', minutes });
          setSheetFor(null);
        }}
      />
    </main>
  );
}
