import type { GradedKind } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type AttendanceMark, AttendanceRow } from '@lg/ui-tg';
import { PencilLine } from 'lucide-react';
import { type Dispatch, type ReactNode, type SetStateAction, useState } from 'react';
import {
  type CommentDrafts,
  gradeKey,
  type GradeValues,
  type LessonGrades,
} from '../../data/grades-map.js';
import { type Marks, nextMark, type RosterStudent } from './attendance-marks.js';
import { RowComments } from './grade-comment.js';
import { FivePicker, GradeField } from './grade-picker.js';

const g = t.grades;
/** Bu holatlarda baho ham, izoh ham yoʻq. */
export const NO_GRADE: ReadonlySet<AttendanceMark['kind']> = new Set(['absent', 'excused']);

interface Form {
  marks: Marks;
  values: GradeValues;
  setValues: Dispatch<SetStateAction<GradeValues>>;
  drafts: CommentDrafts;
  setDrafts: Dispatch<SetStateAction<CommentDrafts>>;
}

export interface LessonRowProps {
  student: RosterStudent;
  form: Form;
  /** Serverdagi holat: sabab faqat saqlangan «kelmadi»ga tegishli. */
  saved?: AttendanceMark;
  grades: LessonGrades | null;
  kind?: GradedKind;
  markDisabled: boolean;
  /** Davomat yopilgan (BR-30): faqat koʻrish. */
  markLocked: boolean;
  gradeDisabled: boolean;
  onMark: (mark: AttendanceMark) => void;
  /** Kechikish daqiqasini tanlash. */
  onMinutes: () => void;
  onPick: () => void;
}

/** Ism tagida: kelmaslik sababi, oldindan aytilgani yoki kechikish daqiqasi. */
function noteOf(p: LessonRowProps, mark: AttendanceMark): ReactNode {
  if (isUnmarked(p)) return undefined;
  if (mark.kind === 'excused') return p.student.excusedNote;
  if (mark.kind === 'absent')
    return (p.saved?.kind === 'absent' && p.student.absentNote) || t.attendance.noReason;
  if (mark.kind === 'present') return undefined;
  const minutes = t.attendance.minutes.replace('{n}', String(mark.minutes));
  if (p.markDisabled || p.markLocked) return minutes;
  const text = `${minutes} · ${t.attendance.change}`;
  return (
    <button
      type="button"
      onClick={p.onMinutes}
      aria-label={t.attendance.changeMinutes.replace('{name}', p.student.name)}
      className="pointer-events-auto -my-1 py-1 text-left text-link"
    >
      {text}
    </button>
  );
}

/**
 * Yopiq (yoki hali boʻlmagan) darsda belgisi yoʻq oʻquvchi «Keldi» emas, «Belgilanmagan»; oldindan
 * aytgani (FR-ATT-7) — «Sababli»ligicha.
 */
const isUnmarked = (p: LessonRowProps) => p.markLocked && !p.saved && !p.student.preExcused;

interface CellProps extends LessonRowProps {
  grades: LessonGrades;
  kind: GradedKind;
}

const setGrade = (p: CellProps, v: number) => {
  p.onPick();
  p.form.setValues((cur) => ({ ...cur, [gradeKey(p.student.id, p.kind)]: v }));
};

/** 0–100: ism yonidagi katak, doim ochiq. Oʻchirilsa — saqlangan bahoga qaytadi. */
function HundredCell(p: CellProps) {
  const key = gradeKey(p.student.id, p.kind);
  const value = p.form.values[key];
  if (p.gradeDisabled && value === undefined) return null;
  const clear = () =>
    p.form.setValues((cur) => {
      const { [key]: _removed, ...rest } = cur;
      const saved = p.grades.saved[key];
      return saved === undefined ? rest : { ...rest, [key]: saved };
    });
  return (
    <GradeField
      name={p.student.name}
      value={value}
      disabled={p.gradeDisabled}
      onPick={(v) => setGrade(p, v)}
      onClear={clear}
    />
  );
}

/** 0–5: qator ostida, «Baho qoʻyish» bilan ochiladi (baho bor boʻlsa — ochiq). */
function FiveCell(p: CellProps) {
  const [opened, setOpened] = useState(false);
  const value = p.form.values[gradeKey(p.student.id, p.kind)];
  if (opened || value !== undefined)
    return (
      <div className="basis-full">
        <FivePicker
          name={p.student.name}
          value={value}
          disabled={p.gradeDisabled}
          onPick={(v) => setGrade(p, v)}
        />
      </div>
    );
  if (p.gradeDisabled) return null;
  return (
    <button
      type="button"
      onClick={() => setOpened(true)}
      aria-label={g.openFor.replace('{name}', p.student.name)}
      className="text-sm font-medium text-link"
    >
      {g.open}
    </button>
  );
}

function CommentPencil({
  name,
  open,
  onClick,
}: {
  name: string;
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={g.addCommentFor.replace('{name}', name)}
      onClick={onClick}
      className="flex size-10 items-center justify-center rounded-full text-link active:opacity-60 min-[360px]:size-11"
    >
      <PencilLine className="size-5" aria-hidden />
    </button>
  );
}

/** Izohlar va yozilayotgani; kelmagan oʻquvchida faqat avval yozilganlari (oʻqish uchun). */
function useComments(p: LessonRowProps, came: boolean) {
  const { id, name, parentOnBot } = p.student;
  const saved = p.grades?.comments?.[id] ?? [];
  const draft = came ? p.form.drafts[id] : undefined;
  const toggle = () =>
    p.form.setDrafts((cur) => {
      const { [id]: own, ...rest } = cur;
      if (!own) return { ...cur, [id]: { text: '', visibility: 'guardian' } };
      return own.text.trim() ? cur : rest;
    });
  const block = (saved.length > 0 || draft) && (
    <>
      <RowComments
        name={name}
        saved={saved}
        draft={draft}
        disabled={p.gradeDisabled}
        onChange={(d) => p.form.setDrafts((cur) => ({ ...cur, [id]: d }))}
      />
      {draft?.visibility === 'guardian' && parentOnBot === false && (
        <p className="basis-full text-xs text-warning">{g.parentNotOnBot}</p>
      )}
    </>
  );
  const pencil = came && !p.gradeDisabled && (
    <CommentPencil name={name} open={Boolean(draft)} onClick={toggle} />
  );
  return { block, pencil };
}

const gradeCell = (p: CellProps) =>
  p.grades.scale === '0_5' ? <FiveCell {...p} /> : <HundredCell key={p.kind} {...p} />;

/** MT-02 qatori (ustoz-1b): davomat, baho va izoh. Kelmaganga baho/izoh yoʻq — sababini bot soʻraydi. */
export function LessonRow(p: LessonRowProps) {
  const { student: s, grades, kind } = p;
  const mark = p.form.marks[s.id] ?? { kind: 'present' };
  const came = !NO_GRADE.has(mark.kind);
  const comments = useComments(p, came);
  const cell = grades && kind && came && gradeCell({ ...p, grades, kind });
  const five = grades?.scale === '0_5' && cell;
  return (
    <AttendanceRow
      name={s.name}
      mark={mark}
      note={noteOf(p, mark)}
      disabled={p.markDisabled}
      locked={p.markLocked}
      unmarked={isUnmarked(p)}
      onToggle={() => p.onMark(nextMark(mark, s.preExcused))}
      field={grades?.scale === '0_100' && cell}
      action={grades && comments.pencil}
    >
      {(five || comments.block) && (
        <div className="flex flex-wrap items-start gap-x-5 gap-y-2">
          {five}
          {comments.block}
        </div>
      )}
    </AttendanceRow>
  );
}
