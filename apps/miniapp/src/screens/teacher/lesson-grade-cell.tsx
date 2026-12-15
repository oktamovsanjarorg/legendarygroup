import type { GradedKind } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { AttendanceMark } from '@lg/ui-tg';
import { type Dispatch, type SetStateAction, useState } from 'react';
import {
  type CommentDrafts,
  gradeKey,
  type GradeValues,
  type LessonGrades,
} from '../../data/grades-map.js';
import type { Marks, RosterStudent } from './attendance-marks.js';
import { RowComments } from './grade-comment.js';
import { FivePicker, HundredInput } from './grade-picker.js';

const g = t.grades;
/** Bu holatlarda baho qoʻyilmaydi (36-band). */
export const NO_GRADE: ReadonlySet<AttendanceMark['kind']> = new Set(['absent', 'excused']);

interface Form {
  marks: Marks;
  values: GradeValues;
  setValues: Dispatch<SetStateAction<GradeValues>>;
  drafts: CommentDrafts;
  setDrafts: Dispatch<SetStateAction<CommentDrafts>>;
}

interface Props {
  student: RosterStudent;
  grades: LessonGrades;
  kind: GradedKind;
  form: Form;
  disabled: boolean;
  onPick: () => void;
}

function cellState(o: {
  s: RosterStudent;
  key: string;
  form: Form;
  disabled: boolean;
  opened: boolean;
}) {
  const { s, key, form: f, disabled, opened } = o;
  const came = !NO_GRADE.has(f.marks[s.id]?.kind ?? 'present');
  const open: CommentDrafts[string] = { text: '', visibility: 'guardian' };
  return {
    came,
    showPicker: came && (opened || f.values[key] !== undefined),
    draft: f.drafts[s.id] ?? (came || disabled ? undefined : open),
  };
}

/**
 * Qator ostida (Sanjar, 36-band — A): keldi — baho katagi yopiq, «Baho qoʻyish» bilan ochiladi
 * (baho bor boʻlsa — ochiq); kelmadi — baho yoʻq, izoh maydoni ochiq (ota-onaga boradi).
 */
export function GradeCell({ student: s, grades, kind, form: f, disabled, onPick }: Props) {
  const [opened, setOpened] = useState(false);
  const Picker = grades.scale === '0_5' ? FivePicker : HundredInput;
  const key = gradeKey(s.id, kind);
  const { came, showPicker, draft } = cellState({ s, key, form: f, disabled, opened });
  return (
    <div className="flex flex-wrap items-start gap-x-5 gap-y-2">
      {showPicker && (
        <div className="basis-full">
          <Picker
            name={s.name}
            value={f.values[key]}
            disabled={disabled}
            onPick={(v) => {
              onPick();
              f.setValues((cur) => ({ ...cur, [key]: v }));
            }}
          />
        </div>
      )}
      {came && !showPicker && !disabled && (
        <button
          type="button"
          onClick={() => setOpened(true)}
          aria-label={g.openFor.replace('{name}', s.name)}
          className="text-sm font-medium text-link"
        >
          {g.open}
        </button>
      )}
      <RowComments
        name={s.name}
        saved={grades.comments?.[s.id] ?? []}
        draft={draft}
        disabled={disabled}
        onChange={(d) => f.setDrafts((cur) => ({ ...cur, [s.id]: d }))}
      />
      {draft?.visibility === 'guardian' && s.parentOnBot === false && (
        <p className="basis-full text-xs text-warning">{g.parentNotOnBot}</p>
      )}
    </div>
  );
}
