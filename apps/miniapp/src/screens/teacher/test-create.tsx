import { miniappMessages as t } from '@lg/i18n';
import { TextField, useClosingConfirmation, useMainButton } from '@lg/ui-tg';
import type { TestSection } from '@lg/contracts';
import { useState } from 'react';
import { SectionsEditor } from './test-sections-editor.js';
import { type SectionDraft, parseSections, sectionsTotal } from '@lg/ui-core';

export interface NewTest {
  title: string;
  /** `YYYY-MM-DD`, Toshkent kuni. */
  date: string;
  maxScore: number;
  /** T-302: bo'limlar (ixtiyoriy) — bo'lsa maks. ball ularning yig'indisi. */
  sections: TestSection[];
}

/** API: nom 1–120, maks. ball musbat butun (`CreateTestRequest`); yuqori chegara — amaliy. */
export const MAX_TEST_SCORE = 1000;

interface Props {
  groupName: string;
  defaultDate: string;
  creating?: boolean;
  error?: string;
  onSubmit: (test: NewTest) => void;
  /** Storybook/test uchun boshlang'ich bo'limlar. */
  initialSections?: SectionDraft[];
}

export function parseNewTest(
  title: string,
  date: string,
  maxScore: string,
  sectionRows: readonly SectionDraft[] = [],
): NewTest | null {
  const name = title.trim();
  const sections = parseSections(sectionRows, MAX_TEST_SCORE);
  if (sections === null) return null;
  const total = sections.length > 0 ? String(sectionsTotal(sections)) : maxScore;
  const max = Number(total);
  const okMax = /^\d+$/.test(total) && max >= 1 && max <= MAX_TEST_SCORE;
  if (name.length === 0 || name.length > 120 || !okMax || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  return { title: name, date, maxScore: max, sections };
}

const maxError = t.testCreate.maxScoreError.replace('{max}', String(MAX_TEST_SCORE));

/** Maks. ball: bo'limsiz — kiritiladi; bo'limli — yig'indi (faqat o'qish). */
function MaxScoreField(p: {
  value: string;
  date: string;
  sections: readonly SectionDraft[];
  onChange: (v: string) => void;
}) {
  if (p.sections.length === 0) {
    const bad = p.value !== '' && parseNewTest('x', p.date, p.value) === null;
    return (
      <TextField
        label={t.testCreate.maxScore}
        inputMode="numeric"
        value={p.value}
        hint={t.testCreate.maxScoreHint.replace('{max}', String(MAX_TEST_SCORE))}
        error={bad ? maxError : null}
        onChange={(e) => p.onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
      />
    );
  }
  const valid = parseSections(p.sections, MAX_TEST_SCORE);
  const sum = valid && valid.length > 0 ? sectionsTotal(valid) : null;
  return (
    <TextField
      label={t.testCreate.maxScore}
      value={sum === null ? '' : String(sum)}
      hint={t.testCreate.sumHint}
      error={sum !== null && sum > MAX_TEST_SCORE ? maxError : null}
      readOnly
    />
  );
}

/** MT-07a Test yaratish (FR-GRD-3, asosiy ustoz — Q-62): nom, sana, maks. ball, bo'limlar (T-302). */
export function TestCreateView({
  groupName,
  defaultDate,
  creating,
  error,
  onSubmit,
  initialSections = [],
}: Props) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [maxScore, setMaxScore] = useState('');
  const [sections, setSections] = useState<SectionDraft[]>(initialSections);
  const parsed = parseNewTest(title, date, maxScore, sections);
  useClosingConfirmation(title.trim().length > 0 || sections.length > 0);
  useMainButton({
    text: t.testCreate.submit,
    onClick: () => parsed && onSubmit(parsed),
    disabled: parsed === null,
    loading: creating,
  });
  return (
    <main className="flex flex-col gap-4 p-2 pt-3">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{t.testCreate.title}</h1>
        <p className="text-sm text-text-muted">{groupName}</p>
      </header>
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
      <MaxScoreField value={maxScore} date={date} sections={sections} onChange={setMaxScore} />
      <SectionsEditor rows={sections} maxTotal={MAX_TEST_SCORE} onChange={setSections} />
    </main>
  );
}
