import type {
  FirstMonthQuote,
  GroupListItem,
  GuardianLinkRequest,
  StudentJoinRequestItem,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { narrow } from '../../test-webapp.js';
import { JoinRequestsView } from './join-requests.js';
import { JoinSheet, type JoinSheetProps } from './join-sheet.js';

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

const g = { id: 'g2', name: 'Matematika A1' } as GroupListItem;

describe('T-229 Yangi oʻquvchilar (Mini App)', () => {
  const none = { onLink: vi.fn(), onInvited: vi.fn(), onOpen: vi.fn(), onParent: vi.fn() };
  const view = (items: StudentJoinRequestItem[], links: GuardianLinkRequest[] = []) => (
    <JoinRequestsView items={items} links={links} today="2026-12-15" {...none} />
  );
  const sheet = (r: StudentJoinRequestItem, extra: Partial<JoinSheetProps> = {}) => (
    <JoinSheet
      req={r}
      groups={[g]}
      month={null}
      busy={false}
      onClose={vi.fn()}
      onLink={vi.fn()}
      onAdd={vi.fn()}
      onSaveMonth={vi.fn()}
      onRepick={vi.fn()}
      onReject={vi.fn()}
      {...extra}
    />
  );

  it('qator: @username, «raqam qoʻlda yozilgan», bugun; bosilsa oyna', () => {
    wrap(view([req]));
    expect(screen.getByText(new RegExp(`${j.typed} · ${t.lessonDays.today}`))).toBeTruthy();
    fireEvent.click(button(/Karimov Bobur \(@bobur\)/));
    expect(none.onOpen).toHaveBeenCalledWith(req);
  });

  it('oyna: bogʻlash, guruh tanlab qoʻshish, qoʻngʻiroq, rad etish', () => {
    const on = { onLink: vi.fn(), onAdd: vi.fn(), onReject: vi.fn() };
    wrap(sheet(req, on));
    expect(screen.getByRole('link').getAttribute('href')).toBe('tel:+998901234567');
    fireEvent.click(button(new RegExp(`${j.link.replace('{name}', 'Karimov Bobur')}.*IELTS B1`)));
    expect(on.onLink).toHaveBeenCalledWith('s1');
    expect(button(j.add).hasAttribute('disabled')).toBe(true);
    fireEvent.click(button('Matematika A1'));
    fireEvent.click(button(j.add));
    expect(on.onAdd).toHaveBeenCalledWith(g);
    fireEvent.click(button(j.reject));
    expect(on.onReject).toHaveBeenCalled();
  });

  it('oy oʻrtasida: summa serverdan, tugma — oy bilan saqlaydi', () => {
    const onSaveMonth = vi.fn();
    const quote = {
      period: '2026-12',
      amount: '200000',
      monthlyPrice: '400000',
      lessonsLeft: 6,
      askFullMonth: true,
    } as FirstMonthQuote;
    Element.prototype.scrollIntoView = vi.fn();
    wrap(sheet(req, { month: { groupId: 'g2', quote }, onSaveMonth }));
    fireEvent.click(button('Matematika A1'));
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(t.firstMonth.full) }));
    fireEvent.click(button(j.add));
    expect(onSaveMonth).toHaveBeenCalledWith(true);
  });

  it('boʻsh — tushuntirish; ota-ona soʻrovi shu sahifada', () => {
    wrap(view([]));
    expect(screen.getByText(j.empty)).toBeTruthy();
    cleanup();
    const link = {
      id: 'l1',
      fullName: 'Olimova Gulchehra',
      phone: '+998904000003',
      createdAt: '2026-12-14T05:00:00Z',
    } as GuardianLinkRequest;
    wrap(view([], [link]));
    expect(screen.getByText(j.parents)).toBeTruthy();
    fireEvent.click(button(/Olimova Gulchehra/));
    expect(none.onParent).toHaveBeenCalledWith(link);
  });

  it('T-558: kompyuterda har soʻrov alohida kartada, telefonda — bitta roʻyxat', () => {
    const items = [req, { ...req, id: 'r2', fullName: 'Aliyev Vali' }];
    narrow();
    wrap(view(items));
    expect(screen.getAllByRole('list')).toHaveLength(1);
    cleanup();
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('min-width'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    wrap(view(items));
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(button(/Aliyev Vali/)).toBeTruthy();
  });

  it('47-band: aniq mos — oynada ogohlantirish', () => {
    const strong: StudentJoinRequestItem = {
      ...req,
      suggestions: [{ ...req.suggestions[0]!, strong: true }],
    };
    wrap(sheet(strong));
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
    wrap(view([byStudent, byGroup, risky]));
    fireEvent.click(button(t.invites.joinLink.replace('{name}', 'Aliyev Vali')));
    expect(none.onLink).toHaveBeenCalledWith(byStudent, invited.studentId);
    fireEvent.click(button(t.invites.joinAdd.replace('{name}', '9-A')));
    expect(none.onInvited).toHaveBeenCalledWith(byGroup, group);
    // 47-band: bazada aniq mos bola bor — bir bosishda takror yozuv ochilmaydi
    expect(
      screen.queryByRole('button', { name: t.invites.joinAdd.replace('{name}', '10-B') }),
    ).toBeNull();
  });
});
