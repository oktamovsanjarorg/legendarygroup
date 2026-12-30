import { formatTime, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { countMarks, saveText } from './lesson-form.js';
import { LessonView, type LessonViewProps } from './lesson.js';
import { LESSON, QUIET_UNTIL, ROSTER } from './mock.js';

afterEach(cleanup);
const l = t.lesson;
const a = t.attendance;
const g = t.grades;
const S = ROSTER.slice(0, 4);
const [S1, S2] = [S[0]!, S[1]!];
const DAY = '2026-11-12';
const GRADES = { scale: '0_5', kinds: ['homework'], saved: {}, date: DAY } as const;
const PRESENT = Object.fromEntries(S.map((s) => [s.id, { kind: 'present' as const }]));

const view = (over: Partial<LessonViewProps> = {}) => {
  const onSave = vi.fn<LessonViewProps['onSave']>(async () => ({
    quietUntil: QUIET_UNTIL,
    offline: false,
  }));
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <LessonView
        lesson={LESSON}
        today={DAY}
        students={S}
        grades={GRADES}
        onSave={onSave}
        {...over}
      />
    </TelegramProvider>,
  );
  return { onSave };
};
const cell = (name: string) =>
  screen.getByRole('textbox', { name: g.pick.replace('{name}', name) });
const pick = (name: string, v: number) =>
  fireEvent.change(cell(name), { target: { value: String(v) } });
const tap = (name: string, state: string) =>
  fireEvent.click(screen.getByRole('button', { name: `${name}: ${state}` }));
const nameButton = (name: string) =>
  screen.queryByRole('button', { name: new RegExp(`^${name}.*${g.addComment}`) });
const saveButton = () => screen.queryByRole('button', { name: /^Saqlash/ });
const openSheet = (name: string) => {
  fireEvent.click(nameButton(name)!);
  return within(screen.getByRole('dialog', { name }));
};
const saved = (onSave: ReturnType<typeof view>['onSave']) => onSave.mock.calls[0]![0];

describe('MT-02 Dars — bitta roʻyxat: davomat, baho, izoh (T-556, FR-ATT-1/2, FR-GRD-1)', () => {
  it('bitta «Saqlash»: kelmagan + baho → birga saqlanadi, keyin xulosa', async () => {
    const { onSave } = view();
    expect(saveButton()?.textContent).toBe('Saqlash · 4/4 keldi');
    tap(S2.name, a.present);
    pick(S1.name, 5);
    expect(saveButton()?.textContent).toBe('Saqlash · 3/4 keldi, 1 baho');
    fireEvent.click(saveButton()!);
    expect(saved(onSave).marks?.[S2.id]).toEqual({ kind: 'absent' });
    expect(saved(onSave).grades).toEqual([{ studentId: S1.id, kind: 'homework', value: 5 }]);
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain(l.summaryTitle);
    expect(status.textContent).toContain(l.absentNames.replace('{names}', S2.name));
    expect(status.textContent).toContain(l.grades.replace('{n}', '1'));
    expect(status.textContent).toContain(formatTime(QUIET_UNTIL));
  });

  it('ikki tur yoqilgan boʻlsa ham boʻlim yoʻq: katak — uy vazifasi, faollik ism tagida', () => {
    const { onSave } = view({
      saved: PRESENT,
      grades: {
        ...GRADES,
        scale: '0_100',
        kinds: ['activity', 'homework'],
        saved: { [`${S1.id}:activity`]: 80, [`${S2.id}:homework`]: 65 },
      },
    });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByText('Faollik: 80')).toBeTruthy();
    expect(cell(S1.name)).toHaveProperty('value', '');
    expect(cell(S2.name)).toHaveProperty('value', '65');
    pick(S1.name, 90);
    fireEvent.click(saveButton()!);
    expect(saved(onSave).grades).toEqual([{ studentId: S1.id, kind: 'homework', value: 90 }]);
  });

  it('faqat faollik yoqilgan guruh — katak oʻsha turga yozadi', () => {
    const { onSave } = view({ grades: { ...GRADES, kinds: ['activity'] } });
    pick(S1.name, 4);
    fireEvent.click(saveButton()!);
    expect(saved(onSave).grades).toEqual([{ studentId: S1.id, kind: 'activity', value: 4 }]);
  });

  it('davomat saqlangan va oʻzgarmagan — faqat baho yuboriladi (BR-31: qayta xabar yoʻq)', () => {
    const { onSave } = view({ saved: PRESENT });
    expect(saveButton()).toBeNull();
    pick(S1.name, 4);
    expect(saveButton()?.textContent).toBe('Saqlash · 1 baho');
    fireEvent.click(saveButton()!);
    expect(saved(onSave).marks).toBeNull();
  });

  it('BR-33: shkaladan katta son yozilmaydi; oʻchirilsa saqlangan bahoga qaytadi', () => {
    view({ saved: PRESENT, grades: { ...GRADES, saved: { [`${S1.id}:homework`]: 3 } } });
    pick(S1.name, 7);
    expect(cell(S1.name)).toHaveProperty('value', '3');
    // «3» yoniga «4» yozildi — yangisi oladi.
    pick(S1.name, 34);
    expect(cell(S1.name)).toHaveProperty('value', '4');
    fireEvent.change(cell(S1.name), { target: { value: '' } });
    fireEvent.blur(cell(S1.name));
    expect(cell(S1.name)).toHaveProperty('value', '3');
    expect(saveButton()).toBeNull();
  });
});

describe('MT-02 izoh va kechikdi — ism oynasi (T-556, FR-GRD-2, BR-31b)', () => {
  it('ibora va oʻz soʻzi → qatorda koʻrinadi, «Saqlash» bilan ota-onaga boradi', async () => {
    const { onSave } = view({ saved: PRESENT });
    expect(screen.getByText(l.tapName)).toBeTruthy();
    const sheet = openSheet(S1.name);
    fireEvent.click(sheet.getByRole('button', { name: 'Mavzuni takrorlasin' }));
    const box = sheet.getByRole('textbox');
    expect(box).toHaveProperty('value', 'Mavzuni takrorlasin');
    fireEvent.change(box, { target: { value: '3-misolni qayta ishlasin' } });
    expect(sheet.getByText(g.sheetHint)).toBeTruthy();
    fireEvent.click(sheet.getByRole('button', { name: g.done }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Izoh: 3-misolni qayta ishlasin')).toBeTruthy();
    expect(saveButton()?.textContent).toBe('Saqlash · 1 izoh');
    fireEvent.click(saveButton()!);
    expect(saved(onSave).comments).toEqual([
      { studentId: S1.id, text: '3-misolni qayta ishlasin', visibility: 'guardian' },
    ]);
    expect((await screen.findByRole('status')).textContent).toContain('1 ta izoh yozildi');
  });

  it('kechikdi: daqiqa bosilsa — ism tagida, yana bosilsa — vaqtida keldi (FR-ATT-1)', () => {
    const { onSave } = view();
    const sheet = openSheet(S1.name);
    fireEvent.click(sheet.getByRole('button', { name: '20' }));
    fireEvent.click(sheet.getByRole('button', { name: g.done }));
    expect(screen.getByText('20 daqiqa kechikdi')).toBeTruthy();
    expect(screen.getByRole('button', { name: `${S1.name}: ${a.lateShort}` })).toBeTruthy();
    expect(saveButton()?.textContent).toBe('Saqlash · 4/4 keldi');
    fireEvent.click(saveButton()!);
    expect(saved(onSave).marks?.[S1.id]).toEqual({ kind: 'late', minutes: 20 });
    fireEvent.click(openSheet(S1.name).getByRole('button', { name: '20' }));
    expect(screen.getByRole('button', { name: `${S1.name}: ${a.present}` })).toBeTruthy();
  });

  it('BR-31a: kelmadi — baho ham, izoh ham yoʻq; yozilgani yuborilmaydi, sababini bot soʻraydi', () => {
    const { onSave } = view();
    pick(S2.name, 3);
    fireEvent.change(openSheet(S2.name).getByRole('textbox'), { target: { value: 'Yaxshi' } });
    fireEvent.click(screen.getByRole('button', { name: g.done }));
    tap(S2.name, a.present);
    expect(nameButton(S2.name)).toBeNull();
    expect(screen.queryByRole('textbox', { name: g.pick.replace('{name}', S2.name) })).toBeNull();
    expect(screen.queryByText('Izoh: Yaxshi')).toBeNull();
    expect(screen.getByText(a.botAsks)).toBeTruthy();
    expect(saveButton()?.textContent).toBe('Saqlash · 3/4 keldi');
    fireEvent.click(saveButton()!);
    expect(saved(onSave)).toMatchObject({ grades: [], comments: [] });
  });

  it('ota-ona botda emas yoki dars eski — oynada rost aytiladi', () => {
    view({ students: [{ ...S1, parentOnBot: false }, S2], today: '2026-11-20', saved: PRESENT });
    const sheet = openSheet(S1.name);
    expect(sheet.getByText(g.parentNotOnBot)).toBeTruthy();
    fireEvent.click(sheet.getByRole('button', { name: g.done }));
    expect(openSheet(S2.name).getByText(g.sheetHintOld)).toBeTruthy();
  });

  it('avval yozilgan izohlar ism tagida; ichkisi — qulf bilan', () => {
    const comments = {
      [S1.id]: [
        { id: '1', text: 'Barakalla', visibility: 'guardian' as const },
        { id: '2', text: 'Uyi uzoq', visibility: 'internal' as const },
      ],
    };
    view({ grades: { ...GRADES, comments } });
    expect(screen.getByText('Izoh: Barakalla')).toBeTruthy();
    expect(screen.getByLabelText(t.student.internal)).toBeTruthy();
  });
});

describe('MT-02 yopiq, oʻtgan va hali boʻlmagan dars (BR-30, BR-37)', () => {
  it('davomat yopiq, baho va izoh — ochiq; kechikish tanlanmaydi', () => {
    const { onSave } = view({ saved: PRESENT, attendanceLocked: 'Qulf' });
    expect(screen.getByText('Qulf')).toBeTruthy();
    expect(screen.getByRole('button', { name: `${S1.name}: ${a.present}` })).toHaveProperty(
      'disabled',
      true,
    );
    pick(S1.name, 4);
    expect(openSheet(S1.name).queryByText(a.lateMinutesPrompt)).toBeNull();
    fireEvent.click(saveButton()!);
    expect(saved(onSave)).toMatchObject({
      marks: null,
      grades: [{ studentId: S1.id, kind: 'homework', value: 4 }],
    });
  });

  it('yopiq darsda belgi qoʻyilmagan — «Belgilanmagan», sanoqda ham yoʻq', () => {
    view({ attendanceLocked: 'Qulf', saved: { [S1.id]: { kind: 'present' } } });
    expect(screen.getByRole('button', { name: `${S1.name}: ${a.present}` })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: `${S2.name}: ${t.staffAttendance.unmarked}` }),
    ).toBeTruthy();
    expect(screen.getByText(l.countCame).textContent).toBe('1 keldi');
  });

  it('FR-ATT-7: hali boʻlmagan darsda oldindan aytgan — «Sababli», sababi bilan', () => {
    const said = { ...S1, preExcused: true, excusedNote: 'Oldindan aytilgan: Toʻy' };
    view({ students: [said, S2], attendanceLocked: 'Hali boʻlmagan', gradesLocked: true });
    expect(screen.getByRole('button', { name: `${S1.name}: ${a.excused}` })).toBeTruthy();
    expect(screen.getByText('Oldindan aytilgan: Toʻy')).toBeTruthy();
    // Baho ham, izoh ham, saqlash ham yoʻq.
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(nameButton(S2.name)).toBeNull();
    expect(saveButton()).toBeNull();
  });

  it('BR-31a: saqlangan «kelmadi»ning sababi ism tagida', () => {
    view({
      students: [{ ...S1, absentNote: 'Kasal, onasi aytdi' }, S2],
      saved: { [S1.id]: { kind: 'absent' } },
    });
    expect(screen.getByText('Kasal, onasi aytdi')).toBeTruthy();
    expect(screen.queryByText(a.botAsks)).toBeNull();
  });

  it('BR-30: oʻtgan kun oʻzgarmaguncha sabab soʻralmaydi; oʻzgarsa — bitta qator, shart emas', () => {
    const { onSave } = view({ today: '2026-11-15', saved: PRESENT });
    const add = () => screen.queryByRole('button', { name: new RegExp(l.reasonAdd) });
    expect(add()).toBeNull();
    // Baho — davomat tuzatishi emas.
    pick(S1.name, 4);
    expect(add()).toBeNull();
    tap(S2.name, a.present);
    expect(saveButton()?.textContent).toBe('Saqlash · 1 ta oʻzgarish, 1 baho');
    fireEvent.click(add()!);
    const box = within(screen.getByRole('dialog')).getByRole('textbox');
    fireEvent.change(box, { target: { value: ' Onasi aytdi ' } });
    fireEvent.click(screen.getByRole('button', { name: l.reasonDone }));
    expect(screen.getByText('Onasi aytdi')).toBeTruthy();
    fireEvent.click(saveButton()!);
    expect(saved(onSave).reason).toBe('Onasi aytdi');
  });

  it('BR-30: sababsiz ham saqlanadi; bugungi va birinchi marta olingan davomatda qator yoʻq', () => {
    const { onSave } = view({ today: '2026-11-15', saved: PRESENT });
    tap(S2.name, a.present);
    fireEvent.click(saveButton()!);
    expect(saved(onSave)).not.toHaveProperty('reason');
    for (const over of [{ saved: PRESENT }, { today: '2026-11-15' }]) {
      cleanup();
      view(over);
      tap(S2.name, a.present);
      expect(saveButton()?.textContent).toBe('Saqlash · 3/4 keldi');
      expect(screen.queryByText(l.reasonAdd)).toBeNull();
    }
  });
});

describe('MT-02 qolgan holatlar', () => {
  it('keshdagi eski dars ustiga yangisi kelsa — saqlash boshqa belgilarni qaytarmaydi', () => {
    const onSave = vi.fn<LessonViewProps['onSave']>(async () => ({
      quietUntil: null,
      offline: false,
    }));
    const page = (saved?: LessonViewProps['saved']) => (
      <TelegramProvider webApp={createFakeWebApp()}>
        <LessonView
          lesson={LESSON}
          today={DAY}
          students={S}
          grades={GRADES}
          onSave={onSave}
          {...(saved ? { saved } : {})}
        />
      </TelegramProvider>
    );
    const { rerender } = render(page());
    rerender(page({ ...PRESENT, [S2.id]: { kind: 'absent' } }));
    expect(screen.getByRole('button', { name: `${S2.name}: ${a.absent}` })).toBeTruthy();
    expect(saveButton()).toBeNull();
    tap(S1.name, a.present);
    fireEvent.click(saveButton()!);
    expect(saved(onSave).marks).toMatchObject({
      [S1.id]: { kind: 'absent' },
      [S2.id]: { kind: 'absent' },
    });
  });

  it('baholash yoqilmagan — davomat va izoh; oflayn saqlash — xulosada ogohlantirish', async () => {
    const { onSave } = view({ grades: { ...GRADES, kinds: [] } });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(nameButton(S1.name)).toBeTruthy();
    onSave.mockResolvedValueOnce({ quietUntil: null, offline: true });
    fireEvent.click(saveButton()!);
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain(l.summaryOffline);
    expect(status.textContent).not.toContain(l.noGrades);
  });

  it('«Test natijasi» va «Natijalar PDF»: saqlanmagan oʻzgarish boʻlsa — «Avval saqlang»', () => {
    const onResults = vi.fn();
    const onQuickTest = vi.fn();
    view({ onResults, onQuickTest });
    fireEvent.click(screen.getByRole('button', { name: l.results }));
    fireEvent.click(screen.getByRole('button', { name: t.quickTest.open }));
    expect(onResults).toHaveBeenCalledOnce();
    expect(onQuickTest).toHaveBeenCalledOnce();
    pick(S1.name, 5);
    expect(screen.getByRole('button', { name: l.results })).toHaveProperty('disabled', true);
    expect(screen.getByText(l.saveFirst)).toBeTruthy();
  });

  it('ruxsat boʻlmasa tugmalar yoʻq', () => {
    view();
    expect(screen.queryByRole('button', { name: l.results })).toBeNull();
    expect(screen.queryByRole('button', { name: t.quickTest.open })).toBeNull();
  });

  it('saveText va countMarks: faqat bori yoziladi', () => {
    const marks = { a: { kind: 'present' as const }, b: { kind: 'absent' as const } };
    const o = { marks, total: 2, comments: 0 };
    expect(saveText({ ...o, attendance: true, grades: 0 })).toBe('Saqlash · 1/2 keldi');
    expect(saveText({ ...o, attendance: false, grades: 3, comments: 1 })).toBe(
      'Saqlash · 3 baho, 1 izoh',
    );
    expect(countMarks(marks, null)).toEqual({ present: 1, absent: 1, late: 0, excused: 0 });
    expect(countMarks(marks, new Set(['b']))).toEqual({
      present: 0,
      absent: 1,
      late: 0,
      excused: 0,
    });
  });
});
