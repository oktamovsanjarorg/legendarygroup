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
import { CheckCircle2, WifiOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  changedGrades,
  type CommentDrafts,
  draftComments,
  gradeKey,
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
import { RowComments } from './grade-comment.js';
import { FivePicker, HundredInput } from './grade-picker.js';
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
  /** Davomatni o'zgartirib bo'lmaydi (BR-30) — sababi matnda. */
  attendanceLocked?: string;
  /** `null` — guruhda baholash yoqilmagan. */
  grades: LessonGrades | null;
  /** BR-37: baho muddati tugagan. */
  gradesLocked: boolean;
  saving?: boolean;
  onSave: (input: LessonSaveInput) => Promise<LessonSaveResult>;
  /** T-312: tezkor test (faqat asosiy ustoz; o'rinbosarga berilmaydi). */
  onQuickTest?: () => void;
  /** Xodim, o'tgan kun (BR-30): davomat o'zgarsa sabab majburiy. */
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
  const grades = open && p.grades ? changedGrades(p.grades.saved, values) : [];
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
    disabled: q.attendance && p.reason !== undefined && p.reason.value.trim().length < 3,
    visible: p.students.length > 0 && (q.attendance || q.n > 0),
  });
  return { marks, setMarks, values, setValues, drafts, setDrafts, summary };
}

type LessonForm = ReturnType<typeof useLessonForm>;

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

/** Yuqoridagi ogohlantirishlar: xulosa, davomat qulfi, baho muddati. */
function Notices(p: { props: LessonViewProps; summary: LessonSummary | null }) {
  const box = 'mx-4 rounded-xl bg-surface-alt p-3 text-sm text-text';
  return (
    <>
      {p.summary && <SummaryCard s={p.summary} />}
      {p.props.attendanceLocked && <p className={box}>{p.props.attendanceLocked}</p>}
      {p.props.grades && p.props.gradesLocked && <p className={box}>{l.gradesLocked}</p>}
    </>
  );
}

interface GradeCellProps {
  student: RosterStudent;
  grades: LessonGrades;
  kind: GradedKind;
  form: LessonForm;
  disabled: boolean;
  onPick: () => void;
}

/** Qator ostida: baho va izoh; kelmagan — xira, lekin baholash mumkin (uy vazifasi). */
function GradeCell({ student: s, grades, kind, form: f, disabled, onPick }: GradeCellProps) {
  const Picker = grades.scale === '0_5' ? FivePicker : HundredInput;
  const key = gradeKey(s.id, kind);
  return (
    <div className={`flex flex-col gap-2 ${f.marks[s.id]?.kind === 'absent' ? 'opacity-70' : ''}`}>
      <Picker
        name={s.name}
        value={f.values[key]}
        disabled={disabled}
        onPick={(v) => {
          onPick();
          f.setValues((cur) => ({ ...cur, [key]: v }));
        }}
      />
      <RowComments
        name={s.name}
        saved={grades.comments?.[s.id] ?? []}
        draft={f.drafts[s.id]}
        disabled={disabled}
        onChange={(d) => f.setDrafts((cur) => ({ ...cur, [s.id]: d }))}
      />
    </div>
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
      <LessonHeader lesson={p.lesson} />
      <Notices props={p} summary={f.summary} />
      {!p.attendanceLocked && <ReasonBlock reason={p.reason} />}
      {p.onQuickTest && (
        <div className="px-4">
          <InlineButton onClick={p.onQuickTest}>{t.quickTest.open}</InlineButton>
        </div>
      )}
      {p.grades && kind && <KindPicker kinds={p.grades.kinds} value={kind} onChange={setKind} />}
      <div className="px-2">
        <Section footer={p.attendanceLocked ? undefined : l.hint}>
          {p.students.map((s) => (
            <AttendanceRow
              key={s.id}
              name={s.name}
              mark={markOf(s.id)}
              preExcused={s.preExcused}
              disabled={busy || Boolean(p.attendanceLocked)}
              onToggle={() => setMark(s.id, toggled(markOf(s.id)))}
              onMore={() => setSheetFor(s)}
            >
              {p.grades && kind && (
                <GradeCell
                  student={s}
                  grades={p.grades}
                  kind={kind}
                  form={f}
                  disabled={busy || p.gradesLocked}
                  onPick={() => h.selection()}
                />
              )}
            </AttendanceRow>
          ))}
        </Section>
      </div>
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
