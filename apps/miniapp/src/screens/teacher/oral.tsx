import type { OralCheckItem } from '@lg/contracts';
import { ORAL_TOPIC_MAX } from '@lg/contracts';
import { formatDateShort, miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  EmptyState,
  InlineButton,
  ListItem,
  Section,
  StatusChip,
  TextField,
  useClosingConfirmation,
  useMainButton,
} from '@lg/ui-tg';
import { MessageCircleQuestion, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { OralRow, type OralRowValue } from './oral-row.js';

const fill = (s: string, v: Record<string, number>) =>
  Object.entries(v).reduce((a, [k, n]) => a.replace(`{${k}}`, String(n)), s);

/** Ro'yxat ohangi: hammasi o'tdi — yashil, yarmidan kami — qizil. */
const tone = (x: OralCheckItem) => {
  const total = x.passed + x.failed;
  if (total === 0) return 'muted' as const;
  if (x.failed === 0) return 'success' as const;
  return x.passed * 2 < total ? ('danger' as const) : ('warning' as const);
};

interface ListProps {
  groupName: string;
  items: readonly OralCheckItem[];
  canCreate: boolean;
  onCreate: () => void;
  onOpen: (item: OralCheckItem) => void;
}

/** MT-15 Savol-javoblar ro'yxati (T-319): mavzu, sana, «7/9 o'tdi». */
export function OralListView({ groupName, items, canCreate, onCreate, onOpen }: ListProps) {
  useMainButton({ text: t.oral.create, onClick: onCreate, visible: canCreate });
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-3">
      <header className="px-1">
        <h1 className="text-xl font-semibold text-text">{t.oral.title}</h1>
        <p className="text-sm text-text-muted">{groupName}</p>
      </header>
      {items.length === 0 ? (
        <EmptyState title={t.oral.empty} hint={t.oral.emptyHint} />
      ) : (
        <Section footer={t.oral.listHint}>
          {items.map((x) => (
            <ListItem
              key={x.id}
              before={<MessageCircleQuestion className="size-5" aria-hidden />}
              title={x.topic}
              subtitle={formatDateShort(new Date(`${x.date}T00:00:00`))}
              after={
                <StatusChip tone={tone(x)}>
                  {fill(t.oral.count, { p: x.passed, n: x.passed + x.failed })}
                </StatusChip>
              }
              chevron
              onClick={() => onOpen(x)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}

export interface OralDraft {
  topic: string;
  date: string;
  marks: { studentId: string; passed: boolean; note?: string }[];
}

interface FormProps {
  groupName: string;
  today: string;
  initial: { topic: string; date: string };
  roster: readonly OralRowValue[];
  editable: boolean;
  saving?: boolean;
  onSave: (draft: OralDraft) => void;
  /** Saqlangan savol-javob — o'chirish (tasdiq bilan). */
  onDelete?: () => void;
}

function toDraft(topic: string, date: string, rows: readonly OralRowValue[]): OralDraft {
  return {
    topic: topic.trim(),
    date,
    marks: rows.flatMap((r) =>
      r.passed === null
        ? []
        : [
            {
              studentId: r.studentId,
              passed: r.passed,
              ...(r.note.trim() ? { note: r.note.trim() } : {}),
            },
          ],
    ),
  };
}

function useOralForm(p: FormProps) {
  const [topic, setTopic] = useState(p.initial.topic);
  const [date, setDate] = useState(p.initial.date);
  const [rows, setRows] = useState<OralRowValue[]>(() => [...p.roster]);
  const [dirty, setDirty] = useState(false);
  const patch = (id: string, v: Partial<OralRowValue>) => {
    setDirty(true);
    setRows((rs) => rs.map((r) => (r.studentId === id ? { ...r, ...v } : r)));
  };
  const allPassed = () => {
    setDirty(true);
    setRows((rs) => rs.map((r) => (r.passed === null ? { ...r, passed: true } : r)));
  };
  const edit = (f: (v: string) => void) => (v: string) => {
    setDirty(true);
    f(v);
  };
  return {
    topic,
    date,
    rows,
    dirty,
    patch,
    allPassed,
    setTopic: edit(setTopic),
    setDate: edit(setDate),
  };
}

/** MT-16 Savol-javob kiritish (T-319): mavzu, sana, har o'quvchiga ✅/❌ bir bosishda. */
export function OralFormView(p: FormProps) {
  const f = useOralForm(p);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const marked = f.rows.filter((r) => r.passed !== null);
  const passed = marked.filter((r) => r.passed).length;
  const ready = p.editable && f.topic.trim().length > 0 && f.date !== '';
  useClosingConfirmation(f.dirty && p.editable);
  useMainButton({
    text: marked.length ? fill(t.oral.save, { p: passed, n: marked.length }) : t.oral.saveEmpty,
    onClick: () => p.onSave(toDraft(f.topic, f.date, f.rows)),
    disabled: !ready,
    loading: p.saving,
    visible: p.editable,
  });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-xl font-semibold text-text">{t.oral.title}</h1>
        <p className="text-sm text-text-muted">{p.groupName}</p>
      </header>
      {!p.editable && (
        <p className="mx-2 rounded-xl bg-warning-bg p-3 text-sm text-warning">{t.oral.readOnly}</p>
      )}
      <TextField
        label={t.oral.topic}
        placeholder={t.oral.topicPlaceholder}
        value={f.topic}
        maxLength={ORAL_TOPIC_MAX}
        disabled={!p.editable}
        onChange={(e) => f.setTopic(e.target.value)}
      />
      <TextField
        label={t.oral.date}
        type="date"
        value={f.date}
        max={p.today}
        disabled={!p.editable}
        onChange={(e) => f.setDate(e.target.value)}
      />
      <OralRoster form={f} editable={p.editable} noteFor={noteFor} onNoteFor={setNoteFor} />
      {p.onDelete && p.editable && (
        <Section>
          <ListItem
            before={<Trash2 className="size-5 text-danger" aria-hidden />}
            title={<span className="text-danger">{t.oral.delete}</span>}
            onClick={() => setConfirm(true)}
          />
        </Section>
      )}
      <ActionSheet
        open={confirm}
        title={t.oral.deleteConfirm}
        cancelLabel={t.attendance.cancel}
        onClose={() => setConfirm(false)}
        actions={[{ label: t.oral.delete, tone: 'danger', onSelect: () => p.onDelete?.() }]}
      />
    </main>
  );
}

function OralRoster(p: {
  form: ReturnType<typeof useOralForm>;
  editable: boolean;
  noteFor: string | null;
  onNoteFor: (id: string | null) => void;
}) {
  const { form: f } = p;
  if (f.rows.length === 0) return <EmptyState title={t.oral.emptyRoster} />;
  const unmarked = f.rows.some((r) => r.passed === null);
  return (
    <Section title={`${t.oral.studentsSection} · ${f.rows.length}`} footer={t.oral.rosterHint}>
      {p.editable && unmarked && (
        <li className="flex justify-end border-b border-border px-3.5 py-2">
          <InlineButton onClick={f.allPassed}>{t.oral.allPassed}</InlineButton>
        </li>
      )}
      {f.rows.map((r) => (
        <OralRow
          key={r.studentId}
          row={r}
          disabled={!p.editable}
          noteOpen={p.noteFor === r.studentId}
          onMark={(passed) => f.patch(r.studentId, { passed })}
          onNote={(note) => f.patch(r.studentId, { note })}
          onToggleNote={() => p.onNoteFor(p.noteFor === r.studentId ? null : r.studentId)}
        />
      ))}
    </Section>
  );
}
