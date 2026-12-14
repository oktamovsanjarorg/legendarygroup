import { miniappMessages as t } from '@lg/i18n';
import { TextArea, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { keyCells } from '../../data/teacher-online-map.js';

const m = t.onlineTeacher;

interface Props {
  title: string;
  questionCount: number;
  variants: number;
  initial: string;
  /** Test hali ochilmagan — «Saqlash va ochish»; ochiq/yopiq — «Saqlash» (qayta baholanadi). */
  isDraft: boolean;
  saving?: boolean;
  /** Server xatolari (qaysi savol). */
  errors: readonly string[];
  onSave: (text: string) => void;
}

/** MT-13 Kalit (FR-TST-2, BR-44): bitta matn maydoni, jonli katakchalar, aniq xato. */
export function OnlineKeyView({
  title,
  questionCount,
  variants,
  initial,
  isDraft,
  saving,
  errors,
  onSave,
}: Props) {
  const [text, setText] = useState(initial);
  const cells = keyCells(text, questionCount, variants);
  const done = cells.filter(Boolean).length;
  useMainButton({
    text: isDraft ? m.saveAndOpen : m.saveKey,
    onClick: () => onSave(text),
    disabled: !text.trim(),
    loading: saving,
  });
  return (
    <main className="flex flex-col gap-4 p-2 pt-3">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{m.keyTitle}</h1>
        <p className="text-sm text-text-muted">{title}</p>
      </header>
      <TextArea
        label={m.keyLabel}
        rows={4}
        value={text}
        autoCapitalize="none"
        autoCorrect="off"
        onChange={(e) => setText(e.target.value)}
      />
      <p className="-mt-2 px-4 text-sm text-text-muted">{m.keyHint}</p>
      <p className="px-2 text-sm text-text-muted tabular-nums">
        {m.keyPreview.replace('{done}', String(done)).replace('{total}', String(questionCount))}
      </p>
      <KeyCells cells={cells} />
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
      {!isDraft && <p className="px-2 text-sm text-text-muted">{m.keyRegradeHint}</p>}
    </main>
  );
}

export function KeyCells({ cells }: { cells: readonly (string | null)[] }) {
  return (
    <ol
      aria-label={m.keyTitle}
      className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1.5 px-2"
    >
      {cells.map((c, i) => (
        <li
          key={i}
          className={`rounded-md px-1 py-1 text-center text-sm tabular-nums ${c ? 'bg-surface-alt text-text' : 'bg-warning-bg text-warning'}`}
        >
          {i + 1}·{c ? c.toUpperCase() : '—'}
        </li>
      ))}
    </ol>
  );
}
