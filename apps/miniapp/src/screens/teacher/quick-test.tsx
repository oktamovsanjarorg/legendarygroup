import { miniappMessages as t } from '@lg/i18n';
import { TextField, useClosingConfirmation, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { MAX_TEST_SCORE, parseNewTest } from './test-create.js';
import { type ScoreItem, ScoresSection, type ScoreStudent, useScoreDraft } from './test-scores.js';

export interface QuickTest {
  title: string;
  maxScore: number;
  results: ScoreItem[];
}

interface Props {
  groupName: string;
  date: string;
  students: readonly ScoreStudent[];
  saving: boolean;
  error?: string;
  onSave: (test: QuickTest) => void;
}

const q = t.quickTest;

/**
 * T-312 (MT-02 ichidan): tezkor test — nom, maks. ball va ballar bitta ekranda, bitta «Saqlash».
 * Sana — dars kuni; roʻyxat — shu kuni guruhda boʻlganlar (API natija qabul qiladigan roʻyxat).
 */
export function QuickTestView(p: Props) {
  const [title, setTitle] = useState(
    q.defaultName.replace('{date}', p.date.slice(5).replace('-', '.')),
  );
  const [maxScore, setMaxScore] = useState('');
  const test = parseNewTest(title, p.date, maxScore);
  const draft = useScoreDraft({}, test?.maxScore ?? MAX_TEST_SCORE);
  const ready = test !== null && draft.invalid.size === 0 && draft.items.length > 0;
  useClosingConfirmation(draft.items.length > 0);
  useMainButton({
    text: ready ? q.save.replace('{n}', String(draft.items.length)) : q.fillFirst,
    onClick: () =>
      ready && p.onSave({ title: test.title, maxScore: test.maxScore, results: draft.items }),
    disabled: !ready,
    loading: p.saving,
  });
  const badMax = maxScore !== '' && test === null && title.trim() !== '';
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      <header className="px-1">
        <h1 className="text-xl font-semibold text-text">{q.title}</h1>
        <p className="text-sm text-text-muted">{p.groupName}</p>
      </header>
      {p.error && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.error}
        </p>
      )}
      <TextField
        label={t.testCreate.name}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextField
        label={t.testCreate.maxScore}
        inputMode="numeric"
        value={maxScore}
        onChange={(e) => setMaxScore(e.target.value)}
        error={
          badMax ? t.testCreate.maxScoreError.replace('{max}', String(MAX_TEST_SCORE)) : undefined
        }
      />
      {test && <ScoresSection students={p.students} maxScore={test.maxScore} draft={draft} />}
    </main>
  );
}
