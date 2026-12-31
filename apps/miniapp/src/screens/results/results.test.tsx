import { resultsMessages as r } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spanRange } from '../../data/results.js';
import {
  attendanceTone,
  attentionReasons,
  byAttendance,
  gradesText,
  missingTone,
  pctText,
  pctTone,
  spanLabel,
  testTone,
} from '../../data/results-format.js';
import { narrow } from '../../test-webapp.js';
import { JournalView } from './journal.js';
import type { FileProps, PeriodProps } from './kit.js';
import { AttentionView } from './attention.js';
import { OverviewView } from './overview.js';
import { attentionMock, journalMock, overviewMock, studentMock, testMock } from './results-mock.js';
import { StudentResultsView } from './student.js';
import { TestResultsView } from './test-results.js';

// Telefon koʻrinishi; kompyuterdagisi — desk-lists.test.tsx.
beforeEach(narrow);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const wrap = (ui: ReactNode): FakeWebApp => {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
};
const noop = () => undefined;
const period = (o: Partial<PeriodProps> = {}): PeriodProps => ({
  period: '2026-12',
  current: '2026-12',
  span: 1,
  onStep: noop,
  onSpan: noop,
  day: '2026-12-10',
  today: '2026-12-10',
  onDay: noop,
  ...o,
});
const file = (o: Partial<FileProps> = {}): FileProps => ({
  busy: false,
  onSend: noop,
  ...o,
});

describe('T-214 natijalar: yordamchilar', () => {
  it('davr: oy, chorak, yil — tanlangan oy bilan tugaydi (yil boshidan oshmaydi)', () => {
    expect(spanRange('2026-02', 1)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(spanRange('2026-02', 3)).toEqual({ from: '2025-12-01', to: '2026-02-28' });
    expect(spanRange('2026-12', 12)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('davr yozuvi: kun, oy, chorak, yil; joriy yildan tashqarisi — yili bilan', () => {
    const v = { period: '2026-12', current: '2026-12', day: '2026-12-26' };
    expect(([0, 1, 3, 12] as const).map((s) => spanLabel(s, v))).toEqual([
      '26-dek',
      'Dekabr',
      'Okt–dek',
      'Yan–dek',
    ]);
    const old = { ...v, period: '2026-02', current: '2027-01' };
    expect(spanLabel(1, old)).toBe('Fevral 2026');
    expect(spanLabel(3, old)).toBe('Dek 2025 – fev 2026');
  });

  it('guruhlar davomati boʻyicha tartibda, maʼlumotsizi oxirida', () => {
    const rows = [{ attendancePct: null }, { attendancePct: 64 }, { attendancePct: 88.5 }];
    expect(byAttendance(rows).map((x) => x.attendancePct)).toEqual([88.5, 64, null]);
  });

  it('dars baholari va foiz', () => {
    expect(gradesText({ att: 'present', lateMin: null, hw: 5, act: 4 })).toBe('5 (4)');
    expect(gradesText({ att: null, lateMin: null, hw: null, act: 0 })).toBe('(0)');
    expect(pctText(66.7)).toBe('66,7%');
    expect(pctText(null)).toBe('—');
  });

  it('rang chegaralari faylniki bilan bir xil (RESULTS_TONES)', () => {
    expect([90, 89.9, 75, 74.9].map(attendanceTone)).toEqual([
      'success',
      'warning',
      'warning',
      'danger',
    ]);
    expect([85, 60, 59].map((v) => pctTone(v))).toEqual(['success', 'warning', 'danger']);
    expect([80, 50, 49].map(testTone)).toEqual(['success', 'warning', 'danger']);
    expect([0, 1, 2].map(missingTone)).toEqual(['default', 'warning', 'danger']);
    expect(pctTone(null)).toBe('default');
  });

  it('eʼtibor sabablari serverdagi qoida bilan bir xil', () => {
    expect(attentionReasons(attentionMock.rows[0]!.summary)).toEqual([
      'attendance',
      'homework',
      'tests',
    ]);
    expect(attentionReasons(journalMock.students[0]!.summary)).toEqual([]);
  });
});

describe('T-214 natijalar ekranlari', () => {
  it('bosh ekran: KPI, guruhga oʻtish, eʼtibor qatori, kesim, fayl', () => {
    const onSend = vi.fn();
    const onGroup = vi.fn();
    const onAttention = vi.fn();
    const onBy = vi.fn();
    wrap(
      <OverviewView
        data={overviewMock}
        attention={attentionMock}
        by="group"
        onBy={onBy}
        period={period()}
        file={file({ onSend })}
        onGroup={onGroup}
        onAttention={onAttention}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Ingliz tili B1/ }));
    expect(onGroup).toHaveBeenCalledWith(overviewMock.rows[0]!.id);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(r.kpi.attention) }));
    expect(onAttention).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('radio', { name: r.byShort.teacher }));
    expect(onBy).toHaveBeenCalledWith('teacher');
    expect(screen.getByText('78,2%')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: r.ui.botSoft }));
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('fayl (T-224): sahifadagi bitta tugma → darhol botga, pastda ikkinchisi yoʻq', () => {
    const onSend = vi.fn();
    const wa = wrap(
      <JournalView
        data={journalMock}
        period={period()}
        file={file({ onSend })}
        onStudent={noop}
        onTest={noop}
      />,
    );
    expect(wa.MainButton.params.text).toBe(r.ui.bot);
    expect(screen.queryByRole('button', { name: r.ui.bot })).toBeNull();
    act(() => wa.MainButton.click());
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('jurnal: oʻquvchi xulosasi va sababi, testga oʻtish, darslar', () => {
    const onStudent = vi.fn();
    const onTest = vi.fn();
    wrap(
      <JournalView
        data={journalMock}
        period={period()}
        file={file()}
        onStudent={onStudent}
        onTest={onTest}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Bekzod/ }));
    expect(onStudent).toHaveBeenCalledWith(journalMock.students[1]!.id);
    expect(screen.getByRole('button', { name: /Bekzod.*davomat/ })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Unit 1/ }));
    expect(onTest).toHaveBeenCalledWith(journalMock.tests[0]!.id);
    expect(screen.getByText(/Present Simple/)).toBeDefined();
  });

  it('oʻquvchi: darsma-dars belgi, testdagi oʻrin, izoh', () => {
    wrap(<StudentResultsView data={studentMock} period={period()} file={file()} />);
    expect(screen.getByText('5 (4)')).toBeDefined();
    expect(screen.getAllByRole('img', { name: 'Keldi' }).length).toBeGreaterThan(0);
    expect(screen.getByText(/1-oʻrin/)).toBeDefined();
    expect(screen.getByText('Juda faol')).toBeDefined();
  });

  it('test: oʻrinlar va yozmaganlar; eʼtibor roʻyxati', () => {
    const onStudent = vi.fn();
    wrap(<TestResultsView data={testMock} file={file()} onStudent={onStudent} />);
    fireEvent.click(screen.getByRole('button', { name: /Bekzod/ }));
    expect(onStudent).toHaveBeenCalledWith(testMock.missing[0]!.studentId);
    cleanup();
    wrap(
      <AttentionView data={attentionMock} period={period()} file={file()} onStudent={onStudent} />,
    );
    expect(screen.getByText(/ta kelmadi, vazifasi yoʻq, testi past/)).toBeDefined();
  });

  it('davr: «Yil» tanlansa — onSpan(12); keyingi oy yopiq (kelajak yoʻq)', () => {
    const onSpan = vi.fn();
    wrap(
      <AttentionView
        data={attentionMock}
        period={period({ onSpan })}
        file={file()}
        onStudent={noop}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: r.ui.span[12] }));
    expect(onSpan).toHaveBeenCalledWith(12);
  });

  it('T-238: «Kun» — oldingi kun va taqvim; kelajak va boʻsh sana olinmaydi', () => {
    const onDay = vi.fn();
    wrap(
      <AttentionView
        data={attentionMock}
        period={period({ span: 0, onDay })}
        file={file()}
        onStudent={noop}
      />,
    );
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Keyingi kun' }).disabled).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Oldingi kun' }));
    expect(onDay).toHaveBeenLastCalledWith('2026-12-09');
    const input = screen.getByLabelText(r.ui.dayLabel);
    fireEvent.change(input, { target: { value: '2026-12-01' } });
    expect(onDay).toHaveBeenLastCalledWith('2026-12-01');
    fireEvent.change(input, { target: { value: '2026-12-25' } });
    fireEvent.change(input, { target: { value: '' } });
    expect(onDay).toHaveBeenCalledTimes(2);
  });
});
