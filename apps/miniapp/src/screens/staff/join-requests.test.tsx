import type { GroupListItem, StudentJoinRequestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { narrow } from '../../test-webapp.js';
import { JoinGroupView, JoinRequestsView } from './join-requests.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const j = t.joinReq;

const req: StudentJoinRequestItem = {
  id: 'r1',
  fullName: 'Karimov Bobur',
  phone: '+998901234567',
  phoneVerified: false,
  username: 'bobur',
  createdAt: '2026-12-15T05:00:00Z',
  suggestions: [
    {
      studentId: 's1',
      fullName: 'Karimov Bobur',
      groupId: 'g1',
      groupName: 'IELTS B1',
      byPhone: true,
    },
  ],
};

describe('T-229 Yangi oʻquvchilar (Mini App)', () => {
  it('qator: @username, «raqam qoʻlda yozilgan»; bogʻlash, guruh, rad etish', () => {
    const on = { onLink: vi.fn(), onGroup: vi.fn(), onInvited: vi.fn(), onReject: vi.fn() };
    wrap(<JoinRequestsView items={[req]} {...on} />);
    expect(screen.getByText(new RegExp(j.typed))).toBeTruthy();
    fireEvent.click(button(/Karimov Bobur \(@bobur\)/));
    expect(screen.getByRole('link').getAttribute('href')).toBe('tel:+998901234567');
    fireEvent.click(
      button(j.linkGroup.replace('{name}', 'Karimov Bobur').replace('{group}', 'IELTS B1')),
    );
    expect(on.onLink).toHaveBeenCalledWith(req, req.suggestions[0]);
    fireEvent.click(button(/Karimov Bobur \(@bobur\)/));
    fireEvent.click(button(j.group));
    expect(on.onGroup).toHaveBeenCalledWith(req);
    fireEvent.click(button(/Karimov Bobur \(@bobur\)/));
    fireEvent.click(button(j.reject));
    expect(on.onReject).toHaveBeenCalledWith(req);
  });

  it('boʻsh — tushuntirish', () => {
    wrap(
      <JoinRequestsView
        items={[]}
        onLink={vi.fn()}
        onGroup={vi.fn()}
        onInvited={vi.fn()}
        onReject={vi.fn()}
      />,
    );
    expect(screen.getByText(j.empty)).toBeTruthy();
  });

  it('T-558: kompyuterda har soʻrov alohida kartada, telefonda — bitta roʻyxat', () => {
    const on = { onLink: vi.fn(), onGroup: vi.fn(), onInvited: vi.fn(), onReject: vi.fn() };
    const items = [req, { ...req, id: 'r2', fullName: 'Aliyev Vali' }];
    narrow();
    wrap(<JoinRequestsView items={items} {...on} />);
    expect(screen.getAllByRole('list')).toHaveLength(1);
    cleanup();
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('min-width'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    wrap(<JoinRequestsView items={items} {...on} />);
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(button(/Aliyev Vali/)).toBeTruthy();
  });

  it('guruh tanlash: guruh bosilsa — oʻsha guruh', () => {
    const g = {
      id: 'g2',
      name: 'Matematika A1',
      course: { id: 'c1', name: 'Matematika' },
      mainTeacher: { id: 't1', fullName: 'Rustamov Aziz' },
    } as GroupListItem;
    const onPick = vi.fn();
    wrap(<JoinGroupView req={req} groups={[g]} busy={false} onPick={onPick} />);
    fireEvent.click(button(/Matematika A1/));
    expect(onPick).toHaveBeenCalledWith(g);
  });

  it('47-band: aniq mos — «Boshqa bola» yorligʻi va guruh sahifasida ogohlantirish', () => {
    const strong: StudentJoinRequestItem = {
      ...req,
      suggestions: [{ ...req.suggestions[0]!, strong: true }],
    };
    const on = { onLink: vi.fn(), onGroup: vi.fn(), onInvited: vi.fn(), onReject: vi.fn() };
    wrap(<JoinRequestsView items={[strong]} {...on} />);
    fireEvent.click(button(/Karimov Bobur \(@bobur\)/));
    expect(screen.queryByRole('button', { name: j.group })).toBeNull();
    fireEvent.click(button(j.groupOther));
    expect(on.onGroup).toHaveBeenCalledWith(strong);
    cleanup();
    wrap(<JoinGroupView req={strong} groups={[]} busy={false} onPick={vi.fn()} />);
    expect(screen.getByRole('alert').textContent).toContain(
      j.strongWarn.replace('{names}', 'Karimov Bobur'),
    );
  });

  it('T-558: havola bilan kelgan — oʻquvchi yoki guruh roʻyxatning oʻzida bir bosishda', () => {
    const invited = {
      ...req.suggestions[0]!,
      fullName: 'Aliyev Vali',
      invited: true,
      strong: true,
    };
    const byStudent = { ...req, id: 'r2', suggestions: [invited] };
    const group = { id: 'g2', name: '9-A' };
    const byGroup = { ...req, id: 'r3', suggestions: [], invitedGroup: group };
    const twin = { ...req.suggestions[0]!, strong: true };
    const risky = {
      ...req,
      id: 'r4',
      suggestions: [twin],
      invitedGroup: { id: 'g3', name: '10-B' },
    };
    const on = { onLink: vi.fn(), onGroup: vi.fn(), onInvited: vi.fn(), onReject: vi.fn() };
    wrap(<JoinRequestsView items={[byStudent, byGroup, risky]} {...on} />);
    fireEvent.click(button(t.invites.joinLink.replace('{name}', 'Aliyev Vali')));
    expect(on.onLink).toHaveBeenCalledWith(byStudent, invited);
    fireEvent.click(button(t.invites.joinAdd.replace('{name}', '9-A')));
    expect(on.onInvited).toHaveBeenCalledWith(byGroup, group);
    // 47-band: bazada aniq mos bola bor — bir bosishda takror yozuv ochilmaydi
    expect(
      screen.queryByRole('button', { name: t.invites.joinAdd.replace('{name}', '10-B') }),
    ).toBeNull();
  });
});
