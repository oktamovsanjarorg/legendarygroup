import type { GradedKind, GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import { formatTime, miniappMessages as t } from '@lg/i18n';
import {
  AttendanceRow,
  type AttendanceMark,
  EmptyState,
  InlineButton,
  Section,
  Segmented,
  useClosingConfirmation,
  useHaptic,
  useMainButton,
} from '@lg/ui-tg';
import { CheckCircle2, FileText, WifiOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  changedGrades,
  type CommentDrafts,
  draftComments,
  type GradeValues,
  type LessonGrades,
} from '../../data/grades-map.js';
import {
  initialMarks,
  isDirty,
  type Marks,
  type RosterStudent,
  toggled,
} from './attendance-marks.js';
import { ReasonBlock } from './attendance.js';
import { GradeCell, NO_GRADE } from './lesson-grade-cell.js';
import { LessonHeader, type LessonInfo } from './lesson-header.js';
import { type LessonSaveResult, type LessonSummary, saveText, summarize } from './lesson-form.js';
import { MarkSheet } from './mark-sheet.js';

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
  reason?: { value: string; onChange: (v: string) => void };
}

export function SummaryCard({ s }: { s: LessonSummary }) {
  const Icon = s.offline ? WifiOff : CheckCircle2;
  const came =
    s.present === s.total
      ? l.allCame
      : l.came.replace('{present}', String(s.present)).replace('{total}', String(s.total));
  const lines = [
    came,
    s.absent.length > 0 && l.absentNames.replace('{names}', s.absent.join(', ')),
    s.grades !== null && (s.grades > 0 ? l.grades.replace('{n}', String(s.grades)) : l.noGrades),
    s.offline
      ? l.summaryOffline
      : s.quietUntil && s.present < s.total && l.notify.replace('{time}', formatTime(s.quietUntil)),
  ].filter((x): x is string => Boolean(x));
  return (
    <div
      role="status"
      className={`mx-4 flex gap-3 rounded-xl p-3 ${s.offline ? 'bg-warning-bg text-warning' : 'bg-success-bg text-success'}`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-semibold">{l.summaryTitle}</p>
        {lines.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </div>
    </div>
  );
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
  // Sanjar (36-band): kelmagan oʻquvchiga baho qoʻyilmaydi — faqat izoh (ota-onaga).
  const came = (id: string) => !NO_GRADE.has(marks[id]?.kind ?? 'present');
  const grades =
    open && p.grades ? changedGrades(p.grades.saved, values).filter((g) => came(g.studentId)) : [];
  const comments = open ? draftComments(drafts) : [];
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

function QuickTestLink({ onClick }: { onClick?: () => void }) {
  if (!onClick) return null;
  return (
    <div className="px-4">
      <InlineButton onClick={onClick}>{t.quickTest.open}</InlineButton>
    </div>
  );
}

/** «Saqlash» ustidagi havola; saqlanmagan oʻzgarish boʻlsa — avval saqlash soʻraladi. */
function ResultsLink({ onClick, dirty }: { onClick?: () => void; dirty: boolean }) {
  if (!onClick) return null;
  return (
    <div className="px-4 text-center">
      {dirty ? (
        <p className="flex min-h-11 items-center justify-center text-sm text-text-muted">
          {l.resultsAfterSave}
        </p>
      ) : (
        <InlineButton onClick={onClick}>
          {/* T-248: emoji oʻrniga lucide ikonka (design-system §2) — hamma telefonda bir xil */}
          <span className="inline-flex items-center gap-1.5">
            <FileText className="size-5" aria-hidden />
            {l.results}
          </span>
        </InlineButton>
      )}
    </div>
  );
}

function KindPicker(p: {
  kinds: readonly GradedKind[];
  value: GradedKind;
  onChange: (k: GradedKind) => void;
}) {
  if (p.kinds.length < 2) return null;
  return (
    <div className="px-4">
      <Segmented
        label={t.grades.kind}
        value={p.value}
        options={p.kinds.map((k) => ({ value: k, label: t.student.gradeKinds[k] }))}
        onChange={p.onChange}
      />
    </div>
  );
}

/** Yuqoridagi ogohlantirishlar: xulosa, o'tgan darsni qachongacha tuzatsa bo'ladi. */
function Notices(p: { note?: string; summary: LessonSummary | null }) {
  return (
    <>
      {p.summary && <SummaryCard s={p.summary} />}
      {p.note && <p className="mx-4 rounded-xl bg-primary/10 p-3 text-sm text-primary">{p.note}</p>}
    </>
  );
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
  const markOf = (id: string): AttendanceMark => f.marks[id] ?? { kind: 'present' };
  return (
    <main className="flex flex-col gap-3 pb-6">
      <LessonHeader lesson={p.lesson} locked={p.attendanceLocked} />
      <Notices note={p.attendanceNote} summary={f.summary} />
      {!p.attendanceLocked && <ReasonBlock reason={p.reason} />}
      <QuickTestLink onClick={p.onQuickTest} />
      {p.grades && kind && <KindPicker kinds={p.grades.kinds} value={kind} onChange={setKind} />}
      <div className="px-2">
        <Section footer={p.attendanceLocked ? undefined : l.hint}>
          {p.students.map((s) => (
            <AttendanceRow
              key={s.id}
              name={s.name}
              mark={markOf(s.id)}
              preExcused={s.preExcused}
              disabled={busy}
              locked={Boolean(p.attendanceLocked)}
              unmarked={Boolean(p.attendanceLocked) && !p.saved?.[s.id]}
              onToggle={() => setMark(s.id, toggled(markOf(s.id)))}
              onMore={() => setSheetFor(s)}
            >
              {p.grades && kind && (
                <GradeCell
                  student={s}
                  grades={p.grades}
                  kind={kind}
                  form={f}
                  disabled={busy || Boolean(p.gradesLocked)}
                  onPick={() => h.selection()}
                />
              )}
            </AttendanceRow>
          ))}
        </Section>
      </div>
      <ResultsLink onClick={p.onResults} dirty={f.dirty} />
      <MarkSheet
        name={sheetFor?.name ?? null}
        onClose={() => setSheetFor(null)}
        onPick={(mark) => {
          if (sheetFor) setMark(sheetFor.id, mark);
          setSheetFor(null);
        }}
      />
    </main>
  );
}
