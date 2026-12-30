import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  emptyNewStudent,
  type NewStudentForm,
  newStudentRequest,
  newStudentValid,
} from '../../data/staff-new.js';
import { groupInfo, NewStudentView, quoteText } from './new-student.js';

afterEach(cleanup);
const c = t.staffNew;
const TODAY = '2026-11-23';
const G = [
  { id: 'g1', name: '1-guruh', course: { id: 'c', name: 'Matematika' } },
  { id: 'g2', name: '2-guruh', course: { id: 'c', name: 'Matematika' } },
];

function Harness(p: { onSave: (f: NewStudentForm) => void }) {
  const [form, setForm] = useState(() => emptyNewStudent(TODAY));
  return (
    <NewStudentView
      today={TODAY}
      groups={G}
      form={form}
      saving={false}
      onForm={setForm}
      onSave={() => p.onSave(form)}
    />
  );
}

describe('MS-04a Yangi oʻquvchi (Q-97)', () => {
  it('T-226: ism + telefon — yetarli; guruh ixtiyoriy, tanlansa kelgan sana chiqadi', () => {
    const wa = createFakeWebApp();
    const onSave = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <Harness onSave={onSave} />
      </TelegramProvider>,
    );
    fireEvent.change(screen.getByLabelText(c.fullName), { target: { value: 'Karimov Aziz' } });
    expect(screen.queryByLabelText(c.birthDate)).toBeNull();
    expect(screen.queryByLabelText(c.guardianPhone)).toBeNull();
    fireEvent.change(screen.getByLabelText(c.phone), { target: { value: '90 123 45 67' } });
    expect(wa.MainButton.params).toMatchObject({ is_visible: true, text: c.save });
    expect(screen.queryByLabelText(c.startDate)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /2-guruh/ }));
    const pressed = screen.getByRole('button', { name: /2-guruh/ }).getAttribute('aria-pressed');
    expect(pressed).toBe('true');
    expect(screen.getByLabelText(c.startDate)).toBeTruthy();
    wa.MainButton.click();
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: 'Karimov Aziz', groupId: 'g2', startDate: TODAY }),
    );
  });

  it('T-527: telefonsiz «Qoʻshish» koʻrinadi, bosilsa saqlamaydi va sababini aytadi', () => {
    const m = t.staffNewForm;
    const wa = createFakeWebApp();
    const onSave = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <Harness onSave={onSave} />
      </TelegramProvider>,
    );
    expect(wa.MainButton.params).toMatchObject({ is_visible: true, is_active: true });
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => wa.MainButton.click());
    expect(screen.getAllByRole('alert').map((x) => x.textContent)).toEqual([
      m.needName,
      m.needPhone,
    ]);
    expect(document.activeElement).toBe(screen.getByLabelText(c.fullName));
    fireEvent.change(screen.getByLabelText(c.fullName), { target: { value: 'Karimov Aziz' } });
    act(() => wa.MainButton.click());
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(document.activeElement).toBe(screen.getByLabelText(c.phone));
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(c.phone), { target: { value: '90 123 45 67' } });
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('T-527: yopiq «Batafsil»dagi xato — oʻzi ochiladi', () => {
    const wa = createFakeWebApp();
    const form = { ...emptyNewStudent(TODAY), fullName: 'Ali Valiyev', phone: '901234567' };
    const view = (guardianName: string) => (
      <TelegramProvider webApp={wa}>
        <NewStudentView
          today={TODAY}
          groups={G}
          form={{ ...form, guardianName }}
          saving={false}
          onForm={vi.fn()}
          onSave={vi.fn()}
        />
      </TelegramProvider>
    );
    const { rerender } = render(view(''));
    rerender(view('Onasi'));
    expect(screen.queryByLabelText(c.guardianPhone)).toBeNull();
    act(() => wa.MainButton.click());
    expect(screen.getByText(t.staffNewForm.needGuardianPhone)).toBeTruthy();
  });

  it('BR-3: birinchi oy narxi koʻrinadi; tugʻilgan sana soʻrovga qoʻshiladi', () => {
    const q = {
      period: '2026-11',
      monthlyPrice: '400000',
      amount: '200000',
      lessonsLeft: 4,
      lessonsTotal: 8,
      askFullMonth: false,
    };
    expect(quoteText(q)).toContain('4/8');
    expect(quoteText({ ...q, amount: '0' })).toContain(t.staffNew.firstMonthClosed.slice(-10));
    expect(quoteText({ ...q, amount: '400000' })).toContain(t.staffNew.firstMonthFull.slice(-10));
    const f = {
      ...emptyNewStudent(TODAY),
      fullName: 'Ali Valiyev',
      groupId: 'g1',
      birthDate: '2015-03-01',
    };
    expect(newStudentRequest(f, false).birthDate).toBe('2015-03-01');
    expect(newStudentValid({ ...f, birthDate: TODAY, phone: '901234567' }, TODAY)).toBe(false);
  });

  it('T-532: oy oʻrtasi — «qancha toʻlaydi?» kulrang izoh oʻrniga; soʻralmasa — izoh', () => {
    const quote = {
      period: '2026-12',
      monthlyPrice: '450000',
      amount: '103000',
      lessonsLeft: 3,
      lessonsTotal: 13,
      askFullMonth: true,
    };
    const onFull = vi.fn();
    const view = (askFullMonth: boolean, full = false) => (
      <TelegramProvider webApp={createFakeWebApp()}>
        <NewStudentView
          today="2026-12-25"
          groups={G}
          form={{ ...emptyNewStudent('2026-12-25'), groupId: 'g1' }}
          saving={false}
          onForm={vi.fn()}
          onSave={vi.fn()}
          firstMonth={{ quote: { ...quote, askFullMonth }, full, onFull }}
        />
      </TelegramProvider>
    );
    const { rerender } = render(view(true));
    expect(screen.getByRole('radiogroup', { name: 'Dekabr uchun qancha toʻlaydi?' })).toBeTruthy();
    const radio = (name: RegExp) => screen.getByRole('radio', { name });
    expect(radio(/103.000.*Qolgan 3 ta dars/).getAttribute('aria-checked')).toBe('true');
    expect(radio(/450.000.*Toʻliq oy/).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText(/^Yanvardan har oy 450.000.soʻm\.$/)).toBeTruthy();
    expect(screen.queryByText(/3\/13/)).toBeNull();
    fireEvent.click(radio(/Toʻliq oy/));
    expect(onFull).toHaveBeenCalledWith(true);
    rerender(view(true, true));
    expect(radio(/Toʻliq oy/).getAttribute('aria-checked')).toBe('true');
    rerender(view(false));
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByText(/3\/13/)).toBeTruthy();
  });

  it('soʻrov: guruh + kelgan sana; ota-ona ismi boʻsh — nomi avtomatik; kelajak sana — yaroqsiz', () => {
    const f = {
      ...emptyNewStudent(TODAY),
      fullName: ' Ali Valiyev ',
      guardianPhone: '901234567',
      groupId: 'g1',
    };
    expect(newStudentRequest(f, false)).toEqual({
      fullName: 'Ali Valiyev',
      phone: null,
      guardians: [
        {
          fullName: 'Ali Valiyev ota-onasi',
          phone: '901234567',
          relation: 'guardian',
          isPrimary: true,
        },
      ],
      enrollment: { groupId: 'g1', startDate: TODAY },
      allowDuplicate: false,
    });
    // T-532: faqat «Toʻliq oy» yuboriladi; standart — maydonsiz (qolgan darslar)
    expect(newStudentRequest(f, false, { firstMonthFull: true }).enrollment).toEqual({
      groupId: 'g1',
      startDate: TODAY,
      firstMonthFull: true,
    });
    expect(newStudentValid({ ...f, startDate: '2026-12-01' }, TODAY)).toBe(false);
    expect(newStudentValid({ ...f, guardianName: 'Onasi', guardianPhone: '' }, TODAY)).toBe(false);
    expect(newStudentRequest({ ...f, guardianPhone: '' }, true).guardians).toEqual([]);
    // Q-132: telefonsiz — yaroqsiz; guruhsiz — aʼzoliksiz
    expect(newStudentValid({ ...f, guardianPhone: '' }, TODAY)).toBe(false);
    expect(newStudentRequest({ ...f, groupId: '' }, false)).not.toHaveProperty('enrollment');
  });

  it('ochiq guruh yoʻq — izoh', () => {
    render(
      <TelegramProvider webApp={createFakeWebApp()}>
        <NewStudentView
          today={TODAY}
          groups={[]}
          form={emptyNewStudent(TODAY)}
          saving={false}
          onForm={vi.fn()}
          onSave={vi.fn()}
        />
      </TelegramProvider>,
    );
    expect(screen.getByText(c.noGroups)).toBeTruthy();
  });

  it('batafsil maʼlumot: bosilsa ochiladi, ota-ona telefoni bilan ham saqlanadi', () => {
    const wa = createFakeWebApp();
    const onSave = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <Harness onSave={onSave} />
      </TelegramProvider>,
    );
    fireEvent.change(screen.getByLabelText(c.fullName), { target: { value: 'Karimov Aziz' } });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(t.staffNewForm.more) }));
    fireEvent.change(screen.getByLabelText(c.birthDate), { target: { value: '2014-05-01' } });
    fireEvent.change(screen.getByLabelText(c.guardianPhone), { target: { value: '90 111 22 33' } });
    wa.MainButton.click();
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ birthDate: '2014-05-01', guardianPhone: '90 111 22 33' }),
    );
  });

  it('guruh ostida: kurs nomi guruhni takrorlamaydi, ustoz koʻrinadi', () => {
    const course = { id: 'c', name: '1-guruh' };
    expect(groupInfo({ id: 'g1', name: '1-guruh', course })).toBeUndefined();
    expect(
      groupInfo({ id: 'g2', name: '2-guruh', course, mainTeacher: { id: 't', fullName: 'Ali' } }),
    ).toBe('1-guruh · Ali');
  });
});
