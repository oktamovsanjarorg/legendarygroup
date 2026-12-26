import { formatTime, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveText } from './lesson-form.js';
import { LessonView, type LessonViewProps } from './lesson.js';
import { LESSON, QUIET_UNTIL, ROSTER } from './mock.js';

afterEach(cleanup);
const l = t.lesson;
const S = ROSTER.slice(0, 4);
const [S1, S2] = [S[0]!, S[1]!];
const GRADES = { scale: '0_5', kinds: ['homework'], saved: {}, date: '2026-11-26' } as const;

const view = (over: Partial<LessonViewProps> = {}) => {
  const wa = createFakeWebApp();
  const onSave = vi.fn<LessonViewProps['onSave']>(async () => ({
    quietUntil: QUIET_UNTIL,
    offline: false,
  }));
  render(
    <TelegramProvider webApp={wa}>
      <LessonView lesson={LESSON} students={S} grades={GRADES} onSave={onSave} {...over} />
    </TelegramProvider>,
  );
  return { wa, onSave };
};
const pick = (name: string, v: number) => {
  // 36-band (A): katak yopiq — avval «Baho qoʻyish».
  const open = screen.queryByRole('button', { name: t.grades.openFor.replace('{name}', name) });
  if (open) fireEvent.click(open);
  fireEvent.click(
    screen
      .getByRole('radiogroup', { name: t.grades.pick.replace('{name}', name) })
      .querySelectorAll('button')[v]!,
  );
};

describe('MT-02 Dars — davomat va baho birga (T-217, FR-ATT-1/2, FR-GRD-1)', () => {
  it('bitta MainButton: kelmagan + baho → birga saqlanadi, keyin xulosa', async () => {
    const { wa, onSave } = view();
    expect(wa.MainButton.params.text).toBe('Saqlash · 4/4 keldi');
    fireEvent.click(screen.getByRole('button', { name: `${S2.name}: ${t.attendance.present}` }));
    pick(S1.name, 5);
    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash · 3/4 keldi, 1 baho'));
    act(() => wa.MainButton.click());
    const input = onSave.mock.calls[0]![0];
    expect(input.marks?.[S2.id]).toEqual({ kind: 'absent' });
    expect(input.grades).toEqual([{ studentId: S1.id, kind: 'homework', value: 5 }]);
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain(l.summaryTitle);
    expect(status.textContent).toContain(l.absentNames.replace('{names}', S2.name));
    expect(status.textContent).toContain(l.grades.replace('{n}', '1'));
    expect(status.textContent).toContain(formatTime(QUIET_UNTIL));
  });

  it('davomat saqlangan va oʻzgarmagan — faqat baho yuboriladi (BR-31: qayta xabar yoʻq)', async () => {
    const saved = Object.fromEntries(S.map((s) => [s.id, { kind: 'present' as const }]));
    const { wa, onSave } = view({ saved });
    expect(wa.MainButton.params.is_visible).toBeFalsy();
    pick(S1.name, 4);
    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash · 1 baho'));
    act(() => wa.MainButton.click());
    expect(onSave.mock.calls[0]![0].marks).toBeNull();
  });

  it('davomat qulflangan (BR-30), baho — ochiq: muddat yoʻq (BR-37)', async () => {
    const saved = Object.fromEntries(S.map((s) => [s.id, { kind: 'present' as const }]));
    const { wa, onSave } = view({ saved, attendanceLocked: 'Qulf' });
    expect(screen.getByText('Qulf')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: `${S1.name}: ${t.attendance.present}` }),
    ).toHaveProperty('disabled', true);
    pick(S1.name, 4);
    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash · 1 baho'));
    act(() => wa.MainButton.click());
    expect(onSave.mock.calls[0]![0]).toMatchObject({
      marks: null,
      grades: [{ studentId: S1.id, kind: 'homework', value: 4 }],
    });
  });

  it('yopiq darsda belgi qoʻyilmagan boʻlsa — «Keldi» emas, «Belgilanmagan»', () => {
    view({ attendanceLocked: 'Qulf', saved: { [S1.id]: { kind: 'present' } } });
    const row = (name: string, label: string) =>
      screen.getByRole('button', { name: `${name}: ${label}` });
    expect(row(S1.name, t.attendance.present)).toBeTruthy();
    expect(row(S2.name, t.staffAttendance.unmarked)).toBeTruthy();
  });

  it('hali boʻlmagan dars (ustoz) — davomat ham, baho ham yopiq', () => {
    const { wa } = view({ attendanceLocked: 'Qulf', gradesLocked: true });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByText(t.grades.open)).toBeNull();
    expect(wa.MainButton.params.is_visible).toBeFalsy();
  });

  it('36-band (A): baho katagi yopiq; kelmadi — baho yoʻq, izoh ochiq (ota-onaga)', async () => {
    const { wa, onSave } = view();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getAllByText(t.grades.open)).toHaveLength(S.length);
    pick(S2.name, 3);
    fireEvent.click(screen.getByRole('button', { name: `${S2.name}: ${t.attendance.present}` }));
    expect(
      screen.queryByRole('radiogroup', { name: t.grades.pick.replace('{name}', S2.name) }),
    ).toBeNull();
    const note = screen.getByRole('textbox', {
      name: t.grades.commentFor.replace('{name}', S2.name),
    });
    fireEvent.change(note, { target: { value: 'Uy vazifasini olib keting' } });
    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash · 3/4 keldi, 1 baho'));
    act(() => wa.MainButton.click());
    const input = onSave.mock.calls[0]![0];
    expect(input.grades).toEqual([]);
    expect(input.comments).toEqual([
      { studentId: S2.id, text: 'Uy vazifasini olib keting', visibility: 'guardian' },
    ]);
  });

  it('36-band: ota-ona botda yoʻq — izoh ostida ogohlantirish', () => {
    view({
      students: [
        { ...S1, parentOnBot: false },
        { ...S2, parentOnBot: true },
      ],
    });
    for (const s of [S1, S2])
      fireEvent.click(screen.getByRole('button', { name: `${s.name}: ${t.attendance.present}` }));
    expect(screen.getAllByText(t.grades.parentNotOnBot)).toHaveLength(1);
  });

  it('baholash yoqilmagan — faqat davomat; oflayn saqlash — xulosada ogohlantirish', async () => {
    const { wa, onSave } = view({ grades: null });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    onSave.mockResolvedValueOnce({ quietUntil: null, offline: true });
    act(() => wa.MainButton.click());
    expect((await screen.findByRole('status')).textContent).toContain(l.summaryOffline);
    expect(screen.getByRole('status').textContent).not.toContain(l.noGrades);
  });

  it('saveText: matn variantlari', () => {
    const marks = { a: { kind: 'present' as const }, b: { kind: 'absent' as const } };
    expect(saveText({ attendance: true, marks, total: 2, grades: 0 })).toBe('Saqlash · 1/2 keldi');
    expect(saveText({ attendance: false, marks, total: 2, grades: 3 })).toBe('Saqlash · 3 baho');
  });

  it('xodim, oʻtgan kun (BR-30): sabab maydoni bor, lekin majburiy emas', () => {
    const { wa } = view({ reason: { value: '', onChange: () => undefined } });
    expect(screen.getByLabelText(t.staffAttendance.reason)).toBeTruthy();
    expect(wa.MainButton.params.is_active).toBe(true);
  });
});

describe('MT-02 «Natijalar PDF» havolasi', () => {
  it('bosilsa — jurnal; saqlanmagan baho boʻlsa — «avval saqlang»', () => {
    const onResults = vi.fn();
    view({ onResults });
    fireEvent.click(screen.getByRole('button', { name: l.results }));
    expect(onResults).toHaveBeenCalledOnce();
    pick(S1.name, 5);
    expect(screen.queryByRole('button', { name: l.results })).toBeNull();
    expect(screen.getByText(l.resultsAfterSave)).toBeTruthy();
  });

  it('ruxsat boʻlmasa havola yoʻq', () => {
    view();
    expect(screen.queryByRole('button', { name: l.results })).toBeNull();
  });
});
