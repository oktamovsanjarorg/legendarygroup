import { miniappMessages as t } from '@lg/i18n';
import { TextArea, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { rangesText, readAnswers } from '../../data/answer-text.js';
import { keyCells } from '../../data/teacher-online-map.js';

const m = t.onlineTeacher;

interface Props {
  title: string;
  questionCount: number;
  variants: number;
  initial: string;
  /** Test hali yuborilmagan — qayta baholash izohi kerak emas. */
  isDraft: boolean;
  saving?: boolean;
  /** Server xatolari (qaysi savol). */
  errors: readonly string[];
  onSave: (text: string, written: string) => void;
  /** T-280: oxirgi N savol yozma (0 — yo'q) va ularning saqlangan kaliti. */
  writtenCount?: number;
  initialWritten?: string;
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
  writtenCount = 0,
  initialWritten = '',
}: Props) {
  const [text, setText] = useState(initial);
  const [written, setWritten] = useState(initialWritten);
  const choiceCount = questionCount - writtenCount;
  const cells = keyCells(text, choiceCount, variants);
  useMainButton({
    text: m.saveKey,
    onClick: () => onSave(text, written),
    disabled:
      !text.trim() || readAnswers(text).twice.length > 0 || (writtenCount > 0 && !written.trim()),
    loading: saving,
  });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{m.keyTitle}</h1>
        <p className="text-[15px] break-words text-text-muted">
          {title} ·{' '}
          {t.testsHub.questions.replace('{n}', String(questionCount)).replace(' ', '\u00a0')}
        </p>
      </header>
      <TextArea
        label={m.keyLabel}
        rows={2}
        value={text}
        autoCapitalize="none"
        autoCorrect="off"
        onChange={(e) => setText(e.target.value)}
      />
      <p className="-mt-2 px-4 text-sm text-text-muted">{m.keyHint}</p>
      <p className="px-1 text-sm text-text-muted tabular-nums">
        {m.keyPreview
          .replace('{done}', String(cells.filter(Boolean).length))
          .replace('{total}', String(choiceCount))}
      </p>
      <Twice text={text} />
      <KeyCells cells={cells} />
      {writtenCount > 0 && (
        <WrittenKey from={choiceCount + 1} value={written} onChange={setWritten} />
      )}
      <KeyErrors errors={errors} />
      {!isDraft && <p className="px-1 text-sm text-text-muted">{m.keyRegradeHint}</p>}
    </main>
  );
}

function KeyErrors({ errors }: { errors: readonly string[] }) {
  if (errors.length === 0) return null;
  return (
    <ul
      role="alert"
      className="mx-2 flex flex-col gap-1 rounded-xl bg-danger-bg p-3 text-sm text-danger"
    >
      {errors.map((e) => (
        <li key={e}>{e}</li>
      ))}
    </ul>
  );
}

function Twice({ text }: { text: string }) {
  const questions = readAnswers(text).twice;
  if (questions.length === 0) return null;
  return (
    <p role="alert" className="px-1 text-sm text-danger">
      {t.newTest.twice.replace('{list}', rangesText(questions))}
    </p>
  );
}

function WrittenKey({
  from,
  value,
  onChange,
}: {
  from: number;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <>
      <TextArea
        label={m.writtenKeyLabel.replace('{from}', String(from))}
        rows={4}
        value={value}
        autoCapitalize="none"
        autoCorrect="off"
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="-mt-2 px-4 text-sm text-text-muted">{m.writtenKeyHint}</p>
    </>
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
