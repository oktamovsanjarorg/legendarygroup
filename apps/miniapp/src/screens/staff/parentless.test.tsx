import type { GuardianCoverage } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ParentConnectView } from './parent-connect.js';
import { ParentlessView } from './parentless.js';

afterEach(cleanup);
const p = t.parentless;
const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);
const data: GuardianCoverage = {
  total: 12,
  withoutParent: 1,
  groups: [{ groupId: 'g1', name: 'IELTS B1', offBot: 3 }],
  students: [{ studentId: 's1', fullName: 'Aliyev Sardor', groups: ['IELTS B1'] }],
};

describe('F-01 «Ota-onasi botda yoʻq» (Q-9 a)', () => {
  it('guruh bosilsa — QR sahifasi, oʻquvchi bosilsa — profili', () => {
    const on = { onGroup: vi.fn(), onStudent: vi.fn() };
    wrap(<ParentlessView data={data} {...on} />);
    fireEvent.click(screen.getByRole('button', { name: /3 bola/ }));
    expect(on.onGroup).toHaveBeenCalledWith('g1');
    fireEvent.click(screen.getByRole('button', { name: /Aliyev Sardor/ }));
    expect(on.onStudent).toHaveBeenCalledWith('s1');
  });

  it('hamma ulangan boʻlsa — boʻsh holat', () => {
    const none = { ...data, withoutParent: 0, groups: [], students: [] };
    wrap(<ParentlessView data={none} onGroup={vi.fn()} onStudent={vi.fn()} />);
    expect(screen.getByText(p.empty)).toBeTruthy();
  });

  it('QR sahifasi: son va faqat botga kirganlar; bosilsa — profili', () => {
    const onStudent = vi.fn();
    const kid = (studentId: string, onBot: boolean) => ({
      studentId,
      fullName: studentId,
      onBot,
      parentOnBot: false,
    });
    wrap(
      <ParentConnectView
        name="IELTS B1"
        qr={null}
        students={[kid('Kirgan', true), kid('Kirmagan', false)]}
        unknown={[]}
        busy={false}
        onAdd={vi.fn()}
        onWho={vi.fn()}
        onStudent={onStudent}
      />,
    );
    expect(screen.getByText('2 tadan 1 tasi kirdi')).toBeTruthy();
    expect(screen.queryByText('Kirmagan')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Kirgan/ }));
    expect(onStudent).toHaveBeenCalledWith('Kirgan');
  });
});
