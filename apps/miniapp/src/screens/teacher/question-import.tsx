import type { QuestionImportPreview } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TextField, useMainButton } from '@lg/ui-tg';
import { FileUp, Send } from 'lucide-react';
import { useRef } from 'react';

const m = t.questionTest;

export interface QuestionImportProps {
  groupName: string;
  title: string;
  onTitle: (v: string) => void;
  fileName: string | null;
  loading: boolean;
  preview: QuestionImportPreview | null;
  error?: string;
  notice?: string;
  saving: boolean;
  onFile: (f: File) => void;
  onSendTemplate: () => void;
  onSave: () => void;
}

const points = (milli: string) => String(Number(milli) / 1000).replace('.', ',');

function Errors({ errors }: { errors: QuestionImportPreview['errors'] }) {
  if (errors.length === 0) return null;
  return (
    <section role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
      <h2 className="font-semibold">{m.errorsTitle.replace('{n}', String(errors.length))}</h2>
      <ul className="mt-1 flex flex-col gap-1">
        {errors.slice(0, 30).map((e, i) => (
          <li key={`${e.line}-${i}`} className="break-words">
            <b>{e.line > 0 ? m.errorLine.replace('{line}', String(e.line)) : m.errorGeneral}:</b>{' '}
            {e.message}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-text-muted">{m.fixHint}</p>
    </section>
  );
}

function Questions({ preview }: { preview: QuestionImportPreview }) {
  return (
    <section className="flex flex-col gap-2 px-2">
      <h2 className="font-semibold text-text">{m.previewTitle}</h2>
      <ol className="flex flex-col gap-2">
        {preview.questions.map((q, i) => (
          <li key={i} className="rounded-xl bg-surface-alt p-3 text-sm">
            <p className="break-words font-semibold text-text">
              {i + 1}. {q.text}
            </p>
            <ul className="mt-1">
              {q.options.map((o, k) => {
                const letter = 'abcdef'[k] ?? '';
                return (
                  <li
                    key={k}
                    className={`break-words ${letter === q.correct ? 'font-semibold text-success' : 'text-text-muted'}`}
                  >
                    {letter.toUpperCase()}) {o}
                    {letter === q.correct ? ' ✓' : ''}
                  </li>
                );
              })}
            </ul>
            <p className="mt-1 text-xs text-text-muted">
              {m.points.replace('{p}', points(String(q.pointsMilli)))}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Pickers(p: QuestionImportProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2 px-2">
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
        {p.fileName ?? m.pickFile}
      </button>
      <button
        type="button"
        onClick={p.onSendTemplate}
        className="flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold text-link"
      >
        <Send className="size-5 shrink-0" aria-hidden />
        {m.sendTemplate}
      </button>
    </div>
  );
}

function Result({ p }: { p: QuestionImportProps }) {
  if (p.loading) return <p className="px-4 text-sm text-text-muted">{m.reading}</p>;
  if (!p.preview) return null;
  const n = p.preview.questions.length;
  return (
    <>
      <p className="px-4 font-semibold text-text">
        {m.found.replace('{n}', String(n)).replace('{p}', points(p.preview.totalPointsMilli))}
      </p>
      <Errors errors={p.preview.errors} />
      {n > 0 && <Questions preview={p.preview} />}
    </>
  );
}

/** MT-12b: tayyor testni (Excel/CSV/Word) yuklash — nom, fayl, oldindan ko'rish, xatolar, saqlash. */
export function QuestionImportView(p: QuestionImportProps) {
  const ok = p.preview?.questions.length ?? 0;
  useMainButton({
    text: p.saving ? m.saving : m.save.replace('{n}', String(ok)),
    onClick: p.onSave,
    disabled: ok === 0 || p.title.trim().length === 0 || !p.preview?.sectionsOk,
    loading: p.saving,
  });
  return (
    <main className="flex flex-col gap-4 p-2 pt-3 pb-24">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{m.importTitle}</h1>
        <p className="text-sm text-text-muted">{p.groupName}</p>
      </header>
      {p.error && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.error}
        </p>
      )}
      {p.notice && <p className="mx-2 rounded-xl bg-surface-alt p-3 text-sm">{p.notice}</p>}
      <TextField
        label={m.name}
        placeholder={m.namePlaceholder}
        value={p.title}
        maxLength={120}
        onChange={(e) => p.onTitle(e.target.value)}
      />
      <p className="px-2 text-sm text-text-muted">{m.importHint}</p>
      <Pickers {...p} />
      <Result p={p} />
    </main>
  );
}
