import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TEST_RESULT } from './mock.js';
import { TestResultView } from './test-result.js';

afterEach(cleanup);
const m = t.testResult;
const view = (r = TEST_RESULT) =>
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <TestResultView r={r} />
    </TelegramProvider>,
  );

describe('T-261 MG-03 onlayn test natijasi', () => {
  it('ball, toʻgʻri/xato/boʻsh, boʻlimlar, guruh oʻrtachasi; Q-42 — oʻrin yoʻq', () => {
    view();
    expect(screen.getByText('82,5%')).toBeTruthy();
    const line = m.score.replace('{score}', '33').replace('{max}', '40');
    expect(screen.getByText(new RegExp(line, 'u'))).toBeTruthy();
    expect(screen.getByText(`${TEST_RESULT.correct}/40`)).toBeTruthy();
    expect(screen.getByText('Passage 3')).toBeTruthy();
    expect(screen.getByText(/Guruh oʻrtachasi: 71%/u)).toBeTruthy();
    expect(screen.queryByText(/oʻrin/u)).toBeNull();
  });

  it('eng koʻp xato qilingan savollar — guruh ulushi va farzand holati', () => {
    view();
    expect(screen.getByText(m.hardest)).toBeTruthy();
    expect(screen.getByText(m.question.replace('{q}', '37'))).toBeTruthy();
    expect(
      screen.getByText(`${m.groupCorrect.replace('{n}', '14')} · ${m.states.wrong}`),
    ).toBeTruthy();
  });

  it('test hali ochiq — «yopilgach koʻrinadi»; bitta boʻlim — roʻyxat chiqmaydi', () => {
    view({
      ...TEST_RESULT,
      closed: false,
      hardest: [],
      sections: TEST_RESULT.sections.slice(0, 1),
    });
    expect(screen.getByText(m.hardestAfterClose)).toBeTruthy();
    expect(screen.queryByText(m.sections)).toBeNull();
  });
});
