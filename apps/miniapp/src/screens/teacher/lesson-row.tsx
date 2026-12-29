import type { GradedKind } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type AttendanceMark, AttendanceRow } from '@lg/ui-tg';
import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { gradeKey, type LessonGrades } from '../../data/grades-map.js';
import { came, nextMark, type RosterStudent } from './attendance-marks.js';
import { GradeField } from './grade-field.js';
import type { LessonForm } from './use-lesson-form.js';

const g = t.grades;

export interface LessonRowProps {
  student: RosterStudent;
  form: LessonForm;
  /** Serverdagi holat: sabab faqat saqlangan «kelmadi»ga tegishli. */
  saved?: AttendanceMark;
  grades: LessonGrades;
  /** Katakdagi baho turi; yoʻq — guruhda baholash yoqilmagan. */
  kind?: GradedKind;
  busy: boolean;
  /** Davomat yopilgan (BR-30): faqat koʻrish. */
  markLocked: boolean;
  /** Hali boʻlmagan dars (BR-37). */
  gradeLocked: boolean;
  active: boolean;
  onMark: (mark: AttendanceMark) => void;
  /** Ism bosildi — izoh oynasi. */
  onOpen: () => void;
}

/**
 * Yopiq (yoki hali boʻlmagan) darsda belgisi yoʻq oʻquvchi ✓ emas, «Belgilanmagan»; oldindan
 * aytgani (FR-ATT-7) — «Sababli»ligicha.
 */
const isUnmarked = (p: LessonRowProps) => p.markLocked && !p.saved && !p.student.preExcused;

/** Davomat haqida: sababi yoki necha daqiqa kechikkani. */
function markNote(p: LessonRowProps, mark: AttendanceMark): ReactNode {
  if (mark.kind === 'excused') return p.student.excusedNote ?? t.attendance.excused;
  if (mark.kind === 'late')
    return (
      <span className="text-warning">
        {t.attendance.lateNote.replace('{n}', String(mark.minutes))}
      </span>
    );
  if (mark.kind !== 'absent') return null;
  return p.saved?.kind === 'absent'
    ? (p.student.absentNote ?? t.attendance.noReason)
    : t.attendance.botAsks;
}

/** Katakda koʻrinmaydigan turdagi baho (ilgari qoʻyilgan «Faollik») — yoʻqolmasin. */
const otherGrades = (p: LessonRowProps): string[] =>
  (['homework', 'activity'] as const)
    .filter((k) => k !== p.kind)
    .flatMap((k) => {
      const v = p.grades.saved[gradeKey(p.student.id, k)];
      return v === undefined ? [] : [`${t.student.gradeKinds[k]}: ${v}`];
    });

function Notes({ p, mark }: { p: LessonRowProps; mark: AttendanceMark }) {
  const { id } = p.student;
  const draft = came(mark) ? p.form.drafts[id]?.text.trim() : '';
  const line = (text: string) => g.commentLine.replace('{text}', () => text);
  return (
    <>
      <span className="block empty:hidden">{!isUnmarked(p) && markNote(p, mark)}</span>
      {otherGrades(p).map((x) => (
        <span key={x} className="block">
          {x}
        </span>
      ))}
      {(p.grades.comments?.[id] ?? []).map((c) => (
        <span key={c.id} className="line-clamp-2">
          {c.visibility === 'internal' && (
            <Lock className="mr-1 inline size-3.5" aria-label={t.student.internal} />
          )}
          {line(c.text)}
        </span>
      ))}
      {draft && <span className="line-clamp-2 text-link">{line(draft)}</span>}
    </>
  );
}

/** Baho katagi; oʻchirilsa — saqlangan bahoga qaytadi. */
function GradeCell(p: LessonRowProps & { kind: GradedKind }) {
  const key = gradeKey(p.student.id, p.kind);
  const value = p.form.values[key];
  if (p.gradeLocked && value === undefined) return null;
  return (
    <GradeField
      name={p.student.name}
      value={value}
      max={p.grades.scale === '0_5' ? 5 : 100}
      disabled={p.busy || p.gradeLocked}
      onPick={(v) => p.form.setGrade(key, v)}
      onClear={() => p.form.setGrade(key, undefined)}
    />
  );
}

/** MT-02 qatori: ✓/✕, yonida baho, ism — izoh. Kelmaganga baho ham, izoh ham yoʻq (BR-31a). */
export function LessonRow(p: LessonRowProps) {
  const { student: s, kind } = p;
  const mark = p.form.marks[s.id] ?? { kind: 'present' };
  const here = came(mark);
  return (
    <AttendanceRow
      name={s.name}
      mark={mark}
      note={<Notes p={p} mark={mark} />}
      disabled={p.busy}
      locked={p.markLocked}
      unmarked={isUnmarked(p)}
      active={p.active}
      onToggle={() => p.onMark(nextMark(mark, s.preExcused))}
      onName={here && !p.busy && !p.gradeLocked ? p.onOpen : undefined}
      nameHint={g.addComment}
      field={here && kind && <GradeCell {...p} kind={kind} />}
    />
  );
}
