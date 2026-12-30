import { miniappMessages as t } from '@lg/i18n';
import { PillChoice, TextField, useClosingConfirmation, useMainButton } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';

export interface NewTest {
  title: string;
  /** `YYYY-MM-DD`, Toshkent kuni. */
  date: string;
  maxScore: number;
}

/** API: nom 1–120, maks. ball musbat butun (`CreateTestRequest`); yuqori chegara — amaliy. */
export const MAX_TEST_SCORE = 1000;

interface Props {
  /** Guruhni shu yerda tanlash (yoki bitta boʻlsa — nomi). */
  groups: readonly { id: string; name: string }[];
  groupId: string | null;
  onGroup: (id: string) => void;
  tabs?: ReactNode;
  defaultDate: string;
  creating?: boolean;
  error?: string;
  onSubmit: (test: NewTest) => void;
}

export function parseNewTest(title: string, date: string, maxScore: string): NewTest | null {
  const name = title.trim();
  const max = Number(maxScore);
  const okMax = /^\d+$/.test(maxScore) && max >= 1 && max <= MAX_TEST_SCORE;
  if (name.length === 0 || name.length > 120 || !okMax || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  return { title: name, date, maxScore: max };
}

/** MT-07a Test yaratish (FR-GRD-3, asosiy ustoz — Q-62): nom, sana, maks. ball. */
export function TestCreateView(p: Props) {
  const { defaultDate, creating, error, onSubmit } = p;
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [maxScore, setMaxScore] = useState('');
  const parsed = parseNewTest(title, date, maxScore);
  const badMax = maxScore !== '' && parseNewTest('x', date, maxScore) === null;
  useClosingConfirmation(title.trim().length > 0);
  useMainButton({
    text: t.testCreate.submit,
    onClick: () => parsed && onSubmit(parsed),
    disabled: parsed === null || p.groupId === null,
    loading: creating,
  });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      <h1 className="px-1 text-2xl font-bold text-text">{t.testCreate.title}</h1>
      {p.tabs}
      {error && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {error}
        </p>
      )}
      <TextField
        label={t.testCreate.name}
        placeholder={t.testCreate.namePlaceholder}
        value={title}
        maxLength={120}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextField
        label={t.testCreate.date}
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <TextField
        label={t.testCreate.maxScore}
        inputMode="numeric"
        value={maxScore}
        hint={t.testCreate.maxScoreHint.replace('{max}', String(MAX_TEST_SCORE))}
        error={badMax ? t.testCreate.maxScoreError.replace('{max}', String(MAX_TEST_SCORE)) : null}
        onChange={(e) => setMaxScore(e.target.value.replace(/\D/g, '').slice(0, 4))}
      />
      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-semibold text-text-muted">{t.testCreate.group}</h2>
        <PillChoice
          label={t.testCreate.group}
          value={p.groupId}
          options={p.groups.map((g) => ({ value: g.id, label: g.name }))}
          onChange={(id) => id && p.onGroup(id)}
        />
        <p className="px-1 text-sm text-text-muted">{t.testCreate.afterSave}</p>
      </section>
    </main>
  );
}
