import type { TeacherCodeRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  DeskButton,
  DeskHeader,
  EmptyState,
  ListItem,
  Section,
  useClosingConfirmation,
  useMainButton,
  useWide,
} from '@lg/ui-tg';
import { Save } from 'lucide-react';
import { useState } from 'react';
import { changedCodes, codeIssues, initialCodes } from './codes-form.js';
import { CodesTable } from './codes-table.js';

interface Props {
  groupName: string;
  rows: readonly TeacherCodeRow[];
  saving?: boolean;
  /** Server xatosi (masalan, band kod — 409). */
  error?: string;
  saved?: boolean;
  onSave: (items: { studentId: string; code: number | null }[]) => void;
}

const c = t.codes;

/** Maydonda turgan — hali saqlanmagan tayyor taklif. */
const isSuggestion = (row: TeacherCodeRow, value: string) =>
  row.code === null && row.suggested !== null && value === String(row.suggested);

function subtitle(row: TeacherCodeRow, value: string, issue: string | undefined) {
  if (issue) return issue === 'duplicate' ? c.duplicate : c.invalid;
  return isSuggestion(row, value) ? c.suggested : undefined;
}

interface RowProps {
  row: TeacherCodeRow;
  value: string;
  issue?: string | undefined;
  onChange: (value: string) => void;
}

const boxLook = (issue: string | undefined, suggestion: boolean) => {
  if (issue) return 'border-danger';
  return suggestion ? 'border-dashed border-primary' : 'border-primary';
};

const CodeInput = ({ row, value, issue, onChange }: RowProps) => (
  <input
    aria-label={row.fullName}
    aria-invalid={issue ? true : undefined}
    inputMode="numeric"
    maxLength={3}
    value={value}
    onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
    className={`min-h-12 w-[4.5rem] rounded-xl border bg-bg text-center text-lg font-bold text-link tabular-nums outline-none focus:ring-2 focus:ring-primary/40 desk:min-h-11 ${boxLook(issue, isSuggestion(row, value))}`}
  />
);

function CodeRow(p: RowProps) {
  return (
    <ListItem
      before={<Avatar name={p.row.fullName} />}
      title={p.row.fullName}
      subtitle={subtitle(p.row, p.value, p.issue)}
      after={<CodeInput {...p} />}
    />
  );
}

/** Tugmada nechta kod saqlanishi yoziladi. */
function saveText(rows: readonly TeacherCodeRow[], changes: ReturnType<typeof changedCodes>) {
  if (!changes || changes.length === 0) return c.save;
  const fresh = changes.every((x) => rows.find((r) => r.studentId === x.studentId)?.code === null);
  return (fresh ? c.saveNew : c.saveChanged).replace('{n}', String(changes.length));
}

/** MT-05a Oʻquvchi kodlari (T-128, Q-92): ustoz kiritadi, tizim boʻsh kodni taklif qiladi. */
export function CodesView({ groupName, rows, saving, error, saved, onSave }: Props) {
  const [values, setValues] = useState(() => initialCodes(rows));
  const issues = codeIssues(values);
  const changes = changedCodes(rows, values);
  useClosingConfirmation(changes !== null && changes.length > 0);
  const wide = useWide();
  const save = () => changes && changes.length > 0 && onSave(changes);
  useMainButton({
    visible: !wide,
    text: saveText(rows, changes),
    onClick: () => changes && changes.length > 0 && onSave(changes),
    disabled: changes === null || changes.length === 0,
    loading: saving,
  });
  if (rows.length === 0) return <EmptyState title={c.empty} hint={c.emptyHint} />;
  const cell = (r: TeacherCodeRow): RowProps => ({
    row: r,
    value: values[r.studentId] ?? '',
    issue: issues[r.studentId],
    onChange: (v) => setValues((prev) => ({ ...prev, [r.studentId]: v })),
  });
  const note = (r: TeacherCodeRow) => subtitle(r, values[r.studentId] ?? '', issues[r.studentId]);
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      {wide ? (
        <DeskHeader title={c.title} sub={groupName}>
          <DeskButton icon={Save} onClick={save}>
            {saveText(rows, changes)}
          </DeskButton>
        </DeskHeader>
      ) : (
        <header className="px-1">
          <h1 className="text-xl font-semibold text-text">{c.title}</h1>
          <p className="text-sm text-text-muted">{groupName}</p>
        </header>
      )}
      {error && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="mx-2 rounded-xl bg-success-bg p-3 text-sm text-success">
          {c.saved}
        </p>
      )}
      {wide ? (
        <CodesTable rows={rows} input={(r) => <CodeInput {...cell(r)} />} note={note} />
      ) : (
        <Section footer={c.hint}>
          {rows.map((r) => (
            <CodeRow key={r.studentId} {...cell(r)} />
          ))}
        </Section>
      )}
    </main>
  );
}
