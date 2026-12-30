import type { PaperRosterItem } from '@lg/contracts';
import { scoreText as numText, miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, Section, StatusChip, TextArea, useMainButton } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { keyCells } from '../../data/teacher-online-map.js';
import { KeyCells } from './online-key.js';

const m = t.onlineTeacher;

interface Props {
  title: string;
  questionCount: number;
  variants: number;
  roster: readonly PaperRosterItem[];
  selectedId: string | null;
  saving?: boolean;
  /** Server xatolari (qaysi savol). */
  errors: readonly string[];
  onSelect: (studentId: string) => void;
  onSave: (studentId: string, answers: string) => void;
  /** Excel bloki (shablon, fayl) va undan keyingi xabarlar — roʻyxatdan oldin. */
  excel?: ReactNode;
}

function scoreText(r: PaperRosterItem, total: number): string {
  if (r.status === 'started') return m.paperInProgress;
  if (!r.score) return m.paperNotEntered;
  return m.paperScore
    .replace('{correct}', String(r.score.correct))
    .replace('{total}', String(total))
    .replace('{percent}', numText(r.score.percent));
}

interface EditorProps {
  student: PaperRosterItem;
  questionCount: number;
  variants: number;
  saving?: boolean;
  errors: readonly string[];
  onSave: (answers: string) => void;
}

/** Tanlangan oʻquvchi: bitta maydon, jonli katakchalar (boʻsh — sariq). */
function Editor({ student, questionCount, variants, saving, errors, onSave }: EditorProps) {
  const [text, setText] = useState(student.answers ?? '');
  const busy = student.status === 'started';
  useMainButton({
    text: m.paperSave,
    onClick: () => onSave(text),
    disabled: !text.trim() || busy,
    loading: saving,
  });
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-surface-alt py-3">
      <h2 className="px-4 font-semibold text-text">{student.fullName}</h2>
      <TextArea
        label={m.keyLabel}
        rows={2}
        value={text}
        autoCapitalize="none"
        autoCorrect="off"
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
      />
      <p className="-mt-2 px-4 text-sm text-text-muted">{busy ? m.paperInProgress : m.paperHint}</p>
      <KeyCells cells={keyCells(text, questionCount, variants)} />
      {errors.length > 0 && (
        <ul
          role="alert"
          className="mx-2 flex flex-col gap-1 rounded-xl bg-danger-bg p-3 text-sm text-danger"
        >
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** T-279 (FR-TST-7) Qogʻoz test: oʻquvchini tanlab javoblar qatorini kiritish; saqlangach keyingisi. */
export function PaperAnswersView(p: Props) {
  const selected = p.roster.find((r) => r.studentId === p.selectedId) ?? null;
  const done = p.roster.filter((r) => r.score).length;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-xl font-semibold text-text">{m.paperTitle}</h1>
        <p className="text-sm text-text-muted">
          {p.title} ·{' '}
          {m.paperEntered
            .replace('{done}', String(done))
            .replace('{total}', String(p.roster.length))}
        </p>
      </header>
      {selected && (
        <Editor
          key={selected.studentId}
          student={selected}
          questionCount={p.questionCount}
          variants={p.variants}
          saving={p.saving}
          errors={p.errors}
          onSave={(answers) => p.onSave(selected.studentId, answers)}
        />
      )}
      {p.excel}
      {p.roster.length === 0 ? (
        <EmptyState title={m.paperEmpty} />
      ) : (
        <Section title={m.paperPick}>
          {p.roster.map((r) => (
            <ListItem
              key={r.studentId}
              title={r.fullName}
              subtitle={`#${r.code} · ${scoreText(r, p.questionCount)}`}
              after={
                r.score ? <StatusChip tone="success">{numText(r.score.percent)}%</StatusChip> : null
              }
              onClick={() => p.onSelect(r.studentId)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}
