import type { GradedKind, GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  Section,
  Segmented,
  useClosingConfirmation,
  useHaptic,
  useMainButton,
} from '@lg/ui-tg';
import { CheckCircle2, Star, WifiOff } from 'lucide-react';
import { useState } from 'react';
import {
  changedGrades,
  type CommentDraft,
  type CommentDrafts,
  draftComments,
  gradeKey,
  type GradeValues,
  type LessonGrades,
} from '../../data/grades-map.js';
import { RowComments } from './grade-comment.js';
import { FivePicker, HundredInput } from './grade-picker.js';
import type { RosterStudent } from './attendance-marks.js';
import { LessonHeader, type LessonInfo } from './lesson-header.js';

const g = t.grades;

export interface GradesViewProps {
  lesson: LessonInfo;
  students: readonly RosterStudent[];
  /** Davomatda «kelmadi» belgilanganlar — xira, lekin baholash mumkin (uy vazifasi). */
  absent: ReadonlySet<string>;
  grades: LessonGrades;
  /** Faqat ko'rish (hali bo'lmagan dars, BR-37). */
  locked: boolean;
  saving?: boolean;
  result?: 'saved' | 'queued' | null;
  /** Tugagach (navbatga tushsa ham) yozilgan izohlar tozalanadi; xatoda — qoladi. */
  onSave: (items: GradeItemInput[], comments: LessonCommentItemInput[]) => unknown;
}

function Notice({ result }: { result: GradesViewProps['result'] }) {
  if (!result) return null;
  const queued = result === 'queued';
  const Icon = queued ? WifiOff : CheckCircle2;
  return (
    <div
      role="status"
      className={`mx-4 flex gap-2 rounded-xl p-3 text-sm ${queued ? 'bg-warning-bg text-warning' : 'bg-success-bg text-success'}`}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {queued ? g.savedOffline : g.saved}
    </div>
  );
}

interface GradeRowsProps {
  students: readonly RosterStudent[];
  absent: ReadonlySet<string>;
  values: GradeValues;
  kind: GradedKind;
  scale: LessonGrades['scale'];
  disabled: boolean;
  hint?: string;
  onPick: (studentId: string, v: number) => void;
  comments: NonNullable<LessonGrades['comments']>;
  drafts: CommentDrafts;
  onDraft: (studentId: string, draft: CommentDraft) => void;
}

function GradeRows(p: GradeRowsProps) {
  const Picker = p.scale === '0_5' ? FivePicker : HundredInput;
  return (
    <div className="px-1">
      <Section footer={p.hint}>
        {p.students.map((s) => (
          <div
            key={s.id}
            className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 ${p.absent.has(s.id) ? 'opacity-70' : ''}`}
          >
            <div className="min-w-0">
              <p className="truncate text-[15px] text-text">{s.name}</p>
              {p.absent.has(s.id) && <p className="text-xs text-text-muted">{g.absent}</p>}
            </div>
            <Picker
              name={s.name}
              value={p.values[gradeKey(s.id, p.kind)]}
              disabled={p.disabled}
              onPick={(v) => p.onPick(s.id, v)}
            />
            <RowComments
              addLink
              name={s.name}
              saved={p.comments[s.id] ?? []}
              draft={p.drafts[s.id]}
              disabled={p.disabled}
              onChange={(d) => p.onDraft(s.id, d)}
            />
          </div>
        ))}
      </Section>
    </div>
  );
}

/** Baholar va izoh qoralamalari; MainButton — o'zgarishlar soni bilan. */
function useGradesForm(p: GradesViewProps) {
  const [values, setValues] = useState<GradeValues>(p.grades.saved);
  const [drafts, setDrafts] = useState<CommentDrafts>({});
  const changed = changedGrades(p.grades.saved, values);
  const comments = draftComments(drafts);
  const n = changed.length + comments.length;
  useClosingConfirmation(n > 0);
  useMainButton({
    text: g.save.replace('{n}', String(n)),
    onClick: () =>
      void Promise.resolve(p.onSave(changed, comments)).then(
        () => setDrafts({}),
        () => undefined,
      ),
    loading: p.saving,
    visible: !p.locked && n > 0,
  });
  return { values, setValues, drafts, setDrafts };
}

/** MT-02b Baholar (FR-GRD-1, 2, BR-33, BR-37): davomatdan keyin bir oqimda — dars → baho, izoh. */
export function GradesView(p: GradesViewProps) {
  const { grades } = p;
  const [kind, setKind] = useState<GradedKind | undefined>(grades.kinds[0]);
  const { values, setValues, drafts, setDrafts } = useGradesForm(p);
  const h = useHaptic();
  if (!kind)
    return (
      <main className="flex flex-col gap-3 pb-6">
        <LessonHeader lesson={p.lesson} />
        <EmptyState
          title={g.off}
          hint={g.offHint}
          action={<Star className="size-6 text-text-muted" aria-hidden />}
        />
      </main>
    );
  const pick = (id: string, v: number) => {
    h.selection();
    setValues((cur) => ({ ...cur, [gradeKey(id, kind)]: v }));
  };
  return (
    <main className="flex flex-col gap-3 pb-6">
      <LessonHeader lesson={p.lesson} />
      <Notice result={p.result} />
      {p.locked && (
        <p className="mx-4 rounded-xl bg-surface-alt p-3 text-sm text-text">{g.locked}</p>
      )}
      {grades.kinds.length > 1 && (
        <div className="px-4">
          <Segmented
            label={g.kind}
            value={kind}
            options={grades.kinds.map((k) => ({ value: k, label: t.student.gradeKinds[k] }))}
            onChange={setKind}
          />
        </div>
      )}
      <GradeRows
        students={p.students}
        absent={p.absent}
        values={values}
        kind={kind}
        scale={grades.scale}
        disabled={p.locked || Boolean(p.saving)}
        hint={p.locked ? undefined : grades.scale === '0_5' ? g.hint : g.hint100}
        onPick={pick}
        comments={grades.comments ?? {}}
        drafts={drafts}
        onDraft={(id, d) => setDrafts((cur) => ({ ...cur, [id]: d }))}
      />
    </main>
  );
}
