import type { TestRaschView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OnlineRasch } from './online-rasch.js';

const m = t.onlineTeacher;
afterEach(cleanup);
const base: TestRaschView = {
  testId: 't',
  state: 'ok',
  legacy: false,
  attempts: 1,
  ready: true,
  needed: 1,
  preliminary: true,
  calibrateAt: 30,
  testPartOnly: true,
  students: [{ studentId: 's', studentName: 'Aliyev Vali', standardScore: 57.2, level: 'B' }],
};
const show = (patch: Partial<TestRaschView> = {}) =>
  render(<OnlineRasch rasch={{ ...base, ...patch }} />);

describe('T-541 BR-53 OnlineRasch', () => {
  it('birinchi topshiruvchi: ball, daraja, «dastlabki» va yozma qism izohi', () => {
    show();
    expect(screen.getByText('57,2')).toBeTruthy();
    expect(screen.getByText('B')).toBeTruthy();
    expect(screen.getByText('Dastlabki ball')).toBeTruthy();
    expect(screen.getByText('30 kishidan keyin aniqlashadi')).toBeTruthy();
    expect(screen.getByText('1/30')).toBeTruthy();
    expect(screen.getByText(new RegExp(m.raschTestPart, 'u'))).toBeTruthy();
  });

  it('30 kishidan keyin «dastlabki» yoʻq', () => {
    show({ preliminary: false, attempts: 30, testPartOnly: false });
    expect(screen.queryByText(/Dastlabki/u)).toBeNull();
    expect(screen.getByText(m.raschHint)).toBeTruthy();
  });

  it('fan aniq emas — sababi yoziladi; chet tili yoki hech kim topshirmagan — boʻlim yoʻq', () => {
    show({ state: 'no_subject', ready: false, students: [] });
    expect(screen.getByText(m.raschNoSubject)).toBeTruthy();
    expect(show({ state: 'not_applicable', ready: false, students: [] }).container.innerHTML).toBe(
      '',
    );
    expect(show({ attempts: 0, ready: false, students: [] }).container.innerHTML).toBe('');
  });

  it('eski test: oldingi matn va 15 kishi sharti', () => {
    show({ legacy: true, preliminary: false });
    expect(screen.getByText(m.raschHintOld)).toBeTruthy();
    show({ legacy: true, ready: false, needed: 15, attempts: 9, students: [] });
    expect(screen.getByText('15 kishidan keyin chiqadi')).toBeTruthy();
    expect(screen.getByText('Hozir 9 kishi topshirdi')).toBeTruthy();
  });
});
