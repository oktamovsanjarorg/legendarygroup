import { formatTime, miniappMessages as t } from '@lg/i18n';
import {
  AttendanceRow,
  type AttendanceMark,
  EmptyState,
  Section,
  TextArea,
  useClosingConfirmation,
  useHaptic,
  useMainButton,
} from '@lg/ui-tg';
import { CheckCircle2, WifiOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  cameCount,
  initialMarks,
  isDirty,
  type Marks,
  type RosterStudent,
  toggled,
} from './attendance-marks.js';
import { LessonHeader, type LessonInfo } from './lesson-header.js';
import { MarkSheet } from './mark-sheet.js';

export interface AttendanceViewProps {
  lesson: LessonInfo;
  students: readonly RosterStudent[];
  /** Avval saqlangan davomat (tahrirlash, BR-30). */
  saved?: Marks;
  /** Saqlanmagan qoralama (ilova yopilib qayta ochilganda tiklanadi). */
  draft?: Marks;
  saving?: boolean;
  /** Saqlangach: shu vaqtgacha tuzatsa, ota-onaga xabar ketmaydi (BR-31, 3 daqiqa). */
  quietUntil?: Date | null;
  /** Internet yo'q — lokal navbatga yozildi (FR-ATT-6). */
  queuedOffline?: boolean;
  /** O'zgartirib bo'lmaydi (BR-30): belgilar ko'rinadi, sababi yuqorida. */
  readOnly?: boolean;
  readOnlyText?: string;
  /** Xodim, o'tgan kun (BR-30): sabab majburiy. */
  reason?: { value: string; onChange: (v: string) => void };
  onSave: (marks: Marks) => void;
  /** Davomat saqlangach — baho qo'yish (FR-GRD-1, bir oqimda). */
  onGrades?: () => void;
}

/** Davomat saqlangan (yoki hozirgina saqlandi / navbatga tushdi) — endi baho qo'yish navbati. */
const attendanceDone = (
  p: Pick<AttendanceViewProps, 'saved' | 'quietUntil' | 'queuedOffline'>,
  dirty: boolean,
) => (Boolean(p.saved) && !dirty) || Boolean(p.quietUntil ?? p.queuedOffline);

function SaveNotice({
  quietUntil,
  queuedOffline,
}: Pick<AttendanceViewProps, 'quietUntil' | 'queuedOffline'>) {
  if (!quietUntil && !queuedOffline) return null;
  const Icon = queuedOffline ? WifiOff : CheckCircle2;
  const text = queuedOffline
    ? t.attendance.savedOffline
    : t.attendance.saved.replace('{time}', formatTime(quietUntil ?? new Date(0)));
  return (
    <div
      role="status"
      className={`mx-4 flex gap-2 rounded-xl p-3 text-sm ${queuedOffline ? 'bg-warning-bg text-warning' : 'bg-success-bg text-success'}`}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {text}
    </div>
  );
}

/** O'tgan kun: sabab maydoni yoki "o'zgartirib bo'lmaydi" izohi. */
export function ReasonBlock(p: { reason: AttendanceViewProps['reason']; lockedText?: string }) {
  if (p.lockedText)
    return <p className="mx-4 rounded-xl bg-surface-alt p-3 text-sm text-text">{p.lockedText}</p>;
  if (!p.reason) return null;
  const { value, onChange } = p.reason;
  return (
    <div className="px-2">
      <TextArea
        label={t.staffAttendance.reason}
        rows={2}
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="px-4 pt-1 text-sm text-text-muted">{t.staffAttendance.reasonHint}</p>
    </div>
  );
}

/** MainButton: saqlash; saqlangach — «Baho qo'yish» (T-185), keyingi qadam o'zi ko'rinadi. */
function useAttendanceButton(p: AttendanceViewProps, marks: Marks, dirty: boolean) {
  const { students, readOnly = false, reason } = p;
  const toGrades = Boolean(p.onGrades) && (readOnly || attendanceDone(p, dirty));
  useMainButton(
    toGrades
      ? { text: t.grades.open, onClick: () => p.onGrades?.(), visible: students.length > 0 }
      : {
          text: t.attendance.save
            .replace('{present}', String(cameCount(marks)))
            .replace('{total}', String(students.length)),
          onClick: () => p.onSave(marks),
          loading: p.saving,
          disabled: reason !== undefined && reason.value.trim().length < 3,
          visible: !readOnly && students.length > 0 && (dirty || !p.saved),
        },
  );
}

/**
 * MT-02 Davomat (FR-ATT-1/2/7, BR-30/31). Mezon: 20 kishi, 2 kelmagan — ≤ 4 teginish
 * (darsni ochish + 2 qator + MainButton), 11-ux §5. Saqlangach MainButton — «Baho qo'yish» (MT-02b).
 */
export function AttendanceView(props: AttendanceViewProps) {
  const { lesson, students, saved, saving, readOnly = false, reason } = props;
  const base = useMemo(() => initialMarks(students, saved), [students, saved]);
  const [marks, setMarks] = useState<Marks>(() => ({ ...base, ...props.draft }));
  const [sheetFor, setSheetFor] = useState<RosterStudent | null>(null);
  const h = useHaptic();
  const dirty = isDirty(base, marks);
  const set = (id: string, mark: AttendanceMark) => {
    h.selection();
    setMarks((m) => ({ ...m, [id]: mark }));
  };
  useClosingConfirmation(dirty);
  useAttendanceButton(props, marks, dirty);
  if (students.length === 0)
    return (
      <main className="flex flex-col gap-3 pb-6">
        <LessonHeader lesson={lesson} />
        <EmptyState title={t.attendance.empty} hint={t.attendance.emptyHint} />
      </main>
    );
  return (
    <main className="flex flex-col gap-3 pb-6">
      <LessonHeader lesson={lesson} />
      <SaveNotice quietUntil={props.quietUntil} queuedOffline={props.queuedOffline} />
      <ReasonBlock reason={reason} lockedText={readOnly ? props.readOnlyText : undefined} />
      <div className="px-2">
        <Section footer={readOnly ? undefined : t.attendance.hint}>
          {students.map((s) => (
            <AttendanceRow
              key={s.id}
              name={s.name}
              mark={marks[s.id] ?? { kind: 'present' }}
              preExcused={s.preExcused}
              disabled={saving || readOnly}
              onToggle={() => set(s.id, toggled(marks[s.id] ?? { kind: 'present' }))}
              onMore={() => setSheetFor(s)}
            />
          ))}
        </Section>
      </div>
      <MarkSheet
        name={sheetFor?.name ?? null}
        onClose={() => setSheetFor(null)}
        onPick={(mark) => {
          if (sheetFor) set(sheetFor.id, mark);
          setSheetFor(null);
        }}
      />
    </main>
  );
}
