import { miniappMessages as t } from '@lg/i18n';
import { TextField, useMainButton } from '@lg/ui-tg';
import { FileUp, Send } from 'lucide-react';
import { useRef } from 'react';
import { QuestionEditor, type EditorProps } from './question-editor.js';

const m = t.questionTest;

export interface CreateForm {
  title: string;
  timeLimit: string;
  /** `datetime-local` qiymati. */
  closesAt: string;
  openNow: boolean;
  groupIds: string[];
}

export interface QuestionCreateProps {
  groupName: string;
  groups: readonly { id: string; name: string }[];
  form: CreateForm;
  onForm: (patch: Partial<CreateForm>) => void;
  editor: EditorProps;
  fileName: string | null;
  loading: boolean;
  /** Fayl xatolari (qator raqami bilan) va qoralama xatolari. */
  problems: readonly string[];
  error?: string;
  notice?: string;
  saving: boolean;
  questionCount: number;
  onFile: (f: File) => void;
  onSendTemplate: () => void;
  onSave: () => void;
}

function Pickers(p: QuestionCreateProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-1 px-1">
      <p className="text-sm text-text-muted">{t.questionTest.importHint}</p>
      <input
        ref={input}
        type="file"
        hidden
        accept=".xlsx,.csv,.docx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) p.onFile(f);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex min-h-11 items-center gap-2 rounded-xl bg-surface-alt px-4 font-semibold text-link"
      >
        <FileUp className="size-5 shrink-0" aria-hidden />
        <span className="min-w-0 truncate">{p.fileName ?? m.fromFile}</span>
      </button>
      <button
        type="button"
        onClick={p.onSendTemplate}
        className="flex min-h-11 items-center gap-2 px-4 font-semibold text-link"
      >
        <Send className="size-5 shrink-0" aria-hidden />
        {m.sendTemplate}
      </button>
      {p.loading && <p className="px-1 text-sm text-text-muted">{m.reading}</p>}
    </div>
  );
}

function Problems({ items }: { items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <section role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
      <h2 className="font-semibold">{m.errorsTitle.replace('{n}', String(items.length))}</h2>
      <ul className="mt-1 flex flex-col gap-1">
        {items.slice(0, 30).map((e, i) => (
          <li key={i} className="break-words">
            {e}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Settings({ p }: { p: QuestionCreateProps }) {
  const { form, onForm } = p;
  const toggle = (id: string) =>
    onForm({
      groupIds: form.groupIds.includes(id)
        ? form.groupIds.filter((g) => g !== id)
        : [...form.groupIds, id],
    });
  return (
    <div className="flex flex-col gap-3">
      <TextField
        label={m.name}
        placeholder={m.namePlaceholder}
        value={form.title}
        maxLength={120}
        onChange={(e) => onForm({ title: e.target.value })}
      />
      <TextField
        label={m.timeLimit}
        inputMode="numeric"
        value={form.timeLimit}
        onChange={(e) => onForm({ timeLimit: e.target.value.replace(/\D/gu, '') })}
      />
      <TextField
        label={m.closesAt}
        type="datetime-local"
        value={form.closesAt}
        onChange={(e) => onForm({ closesAt: e.target.value })}
      />
      {p.groups.length > 1 && (
        <fieldset className="flex flex-col gap-1 px-1">
          <legend className="mb-1 text-sm font-semibold text-text">{m.groups}</legend>
          {p.groups.map((g) => (
            <label key={g.id} className="flex min-h-11 items-center gap-3 text-base text-text">
              <input
                type="checkbox"
                className="size-5"
                checked={form.groupIds.includes(g.id)}
                onChange={() => toggle(g.id)}
              />
              {g.name}
            </label>
          ))}
        </fieldset>
      )}
      <label className="flex items-start gap-3 px-1 text-base text-text">
        <input
          type="checkbox"
          className="mt-1 size-5 shrink-0"
          checked={form.openNow}
          onChange={(e) => onForm({ openNow: e.target.checked })}
        />
        {m.openNow}
      </label>
    </div>
  );
}

/** MT-12b: savollar bilan test — yozish yoki fayldan yuklash, sozlamalar, guruh(lar), saqlash. */
export function QuestionCreateView(p: QuestionCreateProps) {
  const n = p.questionCount;
  useMainButton({
    text: p.saving ? m.saving : (p.form.openNow ? m.saveAndOpen : m.save).replace('{n}', String(n)),
    onClick: p.onSave,
    disabled: n === 0 || !p.form.title.trim() || p.form.groupIds.length === 0,
    loading: p.saving,
  });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-24">
      <header className="px-1">
        <h1 className="text-xl font-semibold text-text">{m.importTitle}</h1>
        <p className="text-sm text-text-muted">{p.groupName}</p>
      </header>
      {p.error && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.error}
        </p>
      )}
      {p.notice && <p className="mx-2 rounded-xl bg-surface-alt p-3 text-sm">{p.notice}</p>}
      <Settings p={p} />
      <Pickers {...p} />
      <Problems items={p.problems} />
      <QuestionEditor {...p.editor} />
    </main>
  );
}
