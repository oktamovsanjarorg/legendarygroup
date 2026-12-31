import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changedCalls, flip, TOGGLE_OF, togglesOf } from '../../data/permission-groups.js';
import { permissionRows, toggleCall, updateBody } from '../../data/staff-people.js';
import { PersonFormView } from './people.js';
import { PersonView } from './person.js';
import { admin, teacher } from './people-mock.js';
import { PermissionsView } from './people-permissions.js';

const c = t.staffPeople;
afterEach(cleanup);
const wrap = (ui: ReactNode): FakeWebApp => {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
};
const noop = () => undefined;
const card = {
  own: false,
  canPermissions: true,
  groups: [{ id: 'g1', name: 'MATH-01' }],
  busy: false,
  onEdit: noop,
  onPermissions: noop,
  onGroup: noop,
  onMessage: noop,
};

describe('MS-31 ruxsatlar (02 §4)', () => {
  it('ota-ona ruxsatlari xodim roʻyxatiga aralashmaydi; delegatsiya — faqat Adminda', () => {
    const rows = permissionRows(teacher).map((r) => r.permission);
    expect(rows).toContain('grade.write');
    expect(rows).not.toContain('ticket.create');
    expect(rows).not.toContain('finance.view');
    expect(permissionRows(admin).find((r) => r.permission === 'finance.view')).toEqual({
      permission: 'finance.view',
      inRole: false,
      effective: true,
    });
  });

  it('almashtirish: standartdan — PUT, oʻzgarganidan — DELETE (standartga)', () => {
    const on = { permission: 'lead.manage', inRole: true, effective: true } as const;
    expect(toggleCall('u', on)).toMatchObject({ method: 'PUT', body: { granted: false } });
    expect(toggleCall('u', { ...on, effective: false })).toMatchObject({ method: 'DELETE' });
    const extra = { permission: 'finance.view', inRole: false, effective: false } as const;
    expect(toggleCall('u', extra)).toMatchObject({ method: 'PUT', body: { granted: true } });
  });

  it('almashtirgichlar: har xodim ruxsati aynan bittasida, hech biri tushib qolmaydi', () => {
    for (const roles of [['admin'], ['teacher'], ['director'], ['admin', 'teacher']] as const) {
      const rows = permissionRows({ roles: [...roles], overrides: [] });
      const inside = togglesOf(rows).flatMap((x) => x.rows.map((r) => r.permission));
      // T-625: olib tashlangan boʻlim ruxsatlari sahifada chiqmaydi
      const shown = rows.filter((r) => TOGGLE_OF[r.permission] !== null);
      expect([...inside].sort()).toEqual(shown.map((r) => r.permission).sort());
    }
  });

  it('tegilmasa va ortiga qaytarilsa hech narsa oʻzgarmaydi', () => {
    const toggles = togglesOf(permissionRows(admin));
    expect(changedCalls('u', toggles, {})).toEqual([]);
    for (const x of toggles) expect(flip(flip({}, x), x)).toEqual({});
  });

  it('bir qismi yoqilgan: tegilmasa shundayligicha, bosilsa — hammasi, yana — hech biri', () => {
    const rows = permissionRows({
      roles: ['admin'],
      overrides: [{ permission: 'attendance.edit_past', granted: false }],
    });
    const toggles = togglesOf(rows);
    const attendance = toggles.find((x) => x.key === 'attendance')!;
    expect(attendance.state).toBe('partial');
    const other = toggles.find((x) => x.key === 'expense')!;
    // Boshqa almashtirgich saqlansa, qisman holatdagiga soʻrov ketmaydi.
    expect(changedCalls('u', toggles, flip({}, other))).toEqual([
      { path: '/rbac/users/u/overrides/expense.manage', method: 'PUT', body: { granted: true } },
    ]);
    const all = flip({}, attendance);
    expect(changedCalls('u', toggles, all)).toEqual([
      { path: '/rbac/users/u/overrides/attendance.edit_past', method: 'DELETE' },
    ]);
    const none = flip(all, attendance);
    expect(changedCalls('u', toggles, none).map((x) => x.method)).toEqual(['PUT', 'PUT']);
    expect(flip(none, attendance)).toEqual({});
  });

  it('ekranda: oʻzgartirilgandagina «Saqlash» faol, faqat tegilgani yuboriladi', () => {
    const onSave = vi.fn();
    const wa = wrap(<PermissionsView person={admin} saving={false} onSave={onSave} />);
    act(() => wa.MainButton.click());
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('switch', { name: c.toggles.leads }));
    expect(onSave).not.toHaveBeenCalled();
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith([
      { path: '/rbac/users/u2/overrides/lead.manage', method: 'PUT', body: { granted: false } },
    ]);
  });
});

describe('MS-31 kartochka (T-160)', () => {
  it('bloklash — tasdiq bilan, guruhlari haqida ogohlantirish', () => {
    const onAction = vi.fn();
    wrap(<PersonView {...card} person={teacher} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(c.block) }));
    expect(onAction).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('MATH-01');
    fireEvent.click([...dialog.querySelectorAll('button')].find((b) => b.textContent === c.block)!);
    expect(onAction).toHaveBeenCalledWith({ kind: 'block' });
  });

  it('oʻzi: bloklash, ruxsat va Direktor rolini olish yoʻq', () => {
    wrap(
      <PersonView
        {...card}
        own
        person={{ ...admin, roles: ['director'], overrides: [] }}
        onAction={noop}
      />,
    );
    expect(screen.queryByRole('button', { name: new RegExp(c.block) })).toBeNull();
    expect(screen.getByRole('switch', { name: t.roles.director })).toHaveProperty('disabled', true);
    expect(screen.queryByText(c.permissionsOpen)).toBeNull();
  });

  it('ota-ona roli bu yerdan olinmaydi; Telegram ulanmagan — bot havolasi QR bilan (T-558)', async () => {
    wrap(<PersonView {...card} person={teacher} onAction={noop} />);
    expect(screen.queryByRole('switch', { name: t.roles.guardian })).toBeNull();
    const qr = t.invites.qr.replace('{name}', teacher.fullName);
    expect(await screen.findByRole('img', { name: qr })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.invites.send })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.invites.copy })).toBeTruthy();
  });

  it('forma: raqam toʻliq boʻlmaguncha saqlanmaydi; faqat oʻzgargan maydon yuboriladi', () => {
    const onSave = vi.fn();
    const wa = wrap(
      <PersonFormView
        form={{ fullName: 'Ali Vali', phone: '+998' }}
        role="teacher"
        own={false}
        saving={false}
        onForm={noop}
        onRole={noop}
        onSave={onSave}
      />,
    );
    act(() => wa.MainButton.click());
    expect(onSave).not.toHaveBeenCalled();
    expect(updateBody({ fullName: teacher.fullName, phone: '90 123 45 67' }, teacher)).toBeNull();
    expect(updateBody({ fullName: ' Yangi ', phone: teacher.phone }, teacher)).toEqual({
      fullName: 'Yangi',
    });
  });
});
