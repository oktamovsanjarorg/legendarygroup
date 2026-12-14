import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
    expect(wa.MainButton.params).not.toMatchObject({ is_visible: true });
    fireEvent.change(screen.getByLabelText(c.fullName), { target: { value: 'Karimov Aziz' } });
    expect(screen.queryByLabelText(c.birthDate)).toBeNull();
    expect(screen.queryByLabelText(c.guardianPhone)).toBeNull();
    expect(wa.MainButton.params).not.toMatchObject({ is_visible: true });
    fireEvent.change(screen.getByLabelText(c.phone), { target: { value: '90 123 45 67' } });
    expect(wa.MainButton.params).toMatchObject({ is_visible: true, text: c.save });
    expect(screen.queryByLabelText(c.startDate)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /2-guruh/ }));
    expect(screen.getByLabelText(c.selected)).toBeTruthy();
    expect(screen.getByLabelText(c.startDate)).toBeTruthy();
    wa.MainButton.click();
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: 'Karimov Aziz', groupId: 'g2', startDate: TODAY }),
    );
  });

  it('BR-3: birinchi oy narxi koʻrinadi; tugʻilgan sana soʻrovga qoʻshiladi', () => {
    const q = {
      period: '2026-11',
      monthlyPrice: '400000',
      amount: '200000',
      lessonsLeft: 4,
      lessonsTotal: 8,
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
