import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkDrafts, type DraftQuestion, emptyQuestion } from '../../data/question-draft.js';
import { QuestionCreateView } from './question-create.js';

afterEach(cleanup);

function Harness({ onSendTemplate = () => {} }: { onSendTemplate?: () => void }) {
  const [drafts, setDrafts] = useState<DraftQuestion[]>([emptyQuestion()]);
  return (
    <TelegramProvider webApp={createFakeWebApp()}>
      <QuestionCreateView
        groupName="MATH-01"
        groups={[
          { id: 'g1', name: 'MATH-01' },
          { id: 'g2', name: 'MATH-02' },
        ]}
        form={{ title: 'T', timeLimit: '', closesAt: '', openNow: true, groupIds: ['g1'] }}
        onForm={() => {}}
        editor={{ drafts, onChange: setDrafts, onImage: () => {}, uploadingIndex: null }}
        fileName="test.xlsx"
        loading={false}
        problems={['4-qator: Savol matni boʻsh.']}
        saving={false}
        questionCount={checkDrafts(drafts).questions.length}
        onFile={() => {}}
        onSendTemplate={onSendTemplate}
        onSave={() => {}}
      />
      <output data-testid="out">{JSON.stringify(checkDrafts(drafts))}</output>
    </TelegramProvider>
  );
}

describe('F-07 savolli test ekrani', () => {
  it('savol yozish: matn, variantlar, toʻgʻri javob, ball; fayl xatolari va guruhlar koʻrinadi', async () => {
    render(<Harness />);
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('1. Savol matni'), '2+2?');
    await u.type(screen.getByLabelText('1. A varianti'), '3');
    await u.type(screen.getByLabelText('1. B varianti'), '4');
    await u.click(screen.getByRole('button', { name: 'Toʻgʻri: B' }));
    const out = JSON.parse(screen.getByTestId('out').textContent ?? '{}');
    expect(out.errors).toEqual([]);
    expect(out.questions).toEqual([
      { text: '2+2?', options: ['3', '4'], correct: 'b', pointsMilli: 1000 },
    ]);
    expect(screen.getByRole('alert').textContent).toContain('4-qator');
    expect(screen.getByLabelText('MATH-02')).toBeTruthy();
  });

  it('savol qoʻshish va oʻchirish; shablon tugmasi', async () => {
    const onSendTemplate = vi.fn();
    render(<Harness onSendTemplate={onSendTemplate} />);
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: /Savol qoʻshish/u }));
    expect(screen.getByText('2-savol')).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Savolni oʻchirish 2' }));
    expect(screen.queryByText('2-savol')).toBeNull();
    await u.click(screen.getByRole('button', { name: /shablon/iu }));
    expect(onSendTemplate).toHaveBeenCalled();
  });
});
