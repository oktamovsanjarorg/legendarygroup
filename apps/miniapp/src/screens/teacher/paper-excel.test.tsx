import type { PaperImportPreview } from '@lg/contracts';
import { errorMessages, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  hasPendingSuggestions,
  paperBatchRows,
  paperReasonText,
} from '../../data/teacher-paper.js';
import { PaperBatchSummary, PaperExcelReview, PaperExcelSection } from './paper-excel.js';

const m = t.onlineTeacher;
afterEach(cleanup);

const row = (
  rowNumber: number,
  studentId: string,
  matchType: 'code' | 'suggested',
  answers: string,
) => ({
  rowNumber,
  studentId,
  studentName: `Oʻquvchi ${studentId}`,
  matchType,
  similarity: matchType === 'suggested' ? 0.8 : null,
  answers,
});

const PREVIEW: PaperImportPreview = {
  rows: [
    row(2, 's1', 'code', 'abcda'),
    row(3, 's2', 'suggested', 'ab-d-'),
    row(5, 's1', 'code', 'abcdd'),
  ],
  unmatched: [{ rowNumber: 4, rawIdentifier: 'Begona', reason: 'STUDENT_NOT_FOUND' }],
};

describe('T-279 qogʻoz test: Excel Mini App orqali (BR-35)', () => {
  it('saqlanadigan qatorlar: taklif faqat tasdiqlansa, bitta oʻquvchi — oxirgi qator', () => {
    expect(hasPendingSuggestions(PREVIEW, new Map())).toBe(true);
    expect(paperBatchRows(PREVIEW, new Map([[3, 'reject']]))).toEqual([
      { studentId: 's1', answers: 'abcdd' },
    ]);
    expect(paperBatchRows(PREVIEW, new Map([[3, 'accept']]))).toEqual([
      { studentId: 's2', answers: 'ab-d-' },
      { studentId: 's1', answers: 'abcdd' },
    ]);
    expect(paperReasonText('STUDENT_NOT_FOUND')).toBe(errorMessages.STUDENT_NOT_FOUND);
    expect(paperReasonText('3-savolda «z» — variant emas.')).toBe('3-savolda «z» — variant emas.');
    expect(paperReasonText('ANSWERS_INVALID', ['2-savolda «x»'])).toBe('2-savolda «x»');
  });

  it('taklif tasdiqlanmaguncha saqlash oʻchiq; tasdiqdan keyin «Saqlash (N ta)»', async () => {
    const wa = createFakeWebApp();
    const onSave = vi.fn();
    const ui = (decisions: Map<number, 'accept' | 'reject'>) => (
      <TelegramProvider webApp={wa}>
        <PaperExcelReview
          fileName="javoblar.xlsx"
          preview={PREVIEW}
          decisions={decisions}
          onDecide={() => undefined}
          onSave={onSave}
          onCancel={() => undefined}
        />
      </TelegramProvider>
    );
    const { rerender } = render(ui(new Map()));
    await waitFor(() =>
      expect(wa.MainButton.params).toMatchObject({
        text: t.testImport.resolveSuggested,
        is_active: false,
      }),
    );
    expect(screen.getByText(errorMessages.STUDENT_NOT_FOUND, { exact: false })).toBeTruthy();
    rerender(ui(new Map([[3, 'accept']])));
    await waitFor(() =>
      expect(wa.MainButton.params).toMatchObject({
        text: m.paperSaveAll.replace('{n}', '2'),
        is_active: true,
      }),
    );
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalled();
  });

  it('fayl tanlanadi, shablon soʻraladi; saqlanmaganlar sababi bilan', () => {
    const onFile = vi.fn();
    const onTemplate = vi.fn();
    render(
      <TelegramProvider webApp={createFakeWebApp()}>
        <PaperExcelSection onSendTemplate={onTemplate} onFileSelect={onFile} />
        <PaperBatchSummary saved={3} failed={[{ name: 'Toshev Olim', reason: 'band' }]} />
      </TelegramProvider>,
    );
    fireEvent.click(screen.getByText(t.testImport.template));
    expect(onTemplate).toHaveBeenCalled();
    const file = new File(['x'], 'javoblar.xlsx');
    fireEvent.change(screen.getByTestId('paper-file'), { target: { files: [file] } });
    expect(onFile).toHaveBeenCalledWith(file);
    expect(screen.getByText(m.paperSavedN.replace('{n}', '3'))).toBeTruthy();
    expect(screen.getByText('Toshev Olim')).toBeTruthy();
  });
});
