import { appWebApp, narrow, wide } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { resolveSplit, sidePath, SPLITS } from './split-view.js';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const SID = '11111111-1111-4111-8111-111111111111';
const admin = {
  id: 'u1',
  fullName: 'A',
  phone: '+998901112233',
  roles: ['admin'],
  activeRole: 'admin',
};
const row = {
  id: SID,
  code: 1042,
  fullName: 'Ali Valiyev',
  birthDate: null,
  phone: null,
  archivedAt: null,
  groups: [],
  frozen: false,
  guardian: null,
};

function fakeApi() {
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '').split('?')[0] ?? '';
    paths.push(path);
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't', user: admin });
    if (path === '/auth/me')
      return json(200, {
        ...admin,
        permissions: ['student.view', 'student.manage', 'lead.manage'],
      });
    if (path === '/students') return json(200, { items: [row], nextCursor: null });
    if (path === '/billing/balances')
      return json(200, { items: [{ studentId: SID, balance: '0' }] });
    if (path === `/billing/ledger/${SID}/summary`)
      return json(200, {
        studentId: SID,
        balance: '0',
        totalDebt: '0',
        totalAdvance: '0',
        isCritical: false,
        billingPending: false,
        paidMonths: null,
      });
    return json(404, { code: 'NOT_FOUND' });
  });
  return paths;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Keng ekran: roʻyxat + tafsilot (T-164)', () => {
  it('tafsilotda chap panel — oxirgi ochilgan mos roʻyxat; mos kelmasa — yoʻq', () => {
    const debtors = SPLITS.find((s) => s.list === '/staff/debtors') ?? null;
    expect(resolveSplit('/staff/search', null)).toMatchObject({ detail: false });
    expect(resolveSplit(`/staff/student/${SID}`, debtors)?.split.list).toBe('/staff/debtors');
    expect(resolveSplit(`/staff/student/${SID}`, null)?.split.list).toBe('/staff/search');
    expect(resolveSplit('/staff/leads/x', debtors)?.split.list).toBe('/staff/leads');
    expect(resolveSplit('/staff/cash', debtors)).toBeNull();
    // T-564: ota-ona — toʻlovlar va chek yonma-yon.
    expect(resolveSplit('/receipt/LG-1', null)).toMatchObject({
      detail: true,
      split: { list: '/payments' },
    });
  });

  it('T-573: «Testlar»dan ochilgan qogʻoz test shu roʻyxat yonida, menyuda ham «Testlar»', () => {
    const tests = SPLITS.find((s) => s.list === '/tests') ?? null;
    const paper = '/staff/groups/g1/tests/t1';
    expect(resolveSplit('/tests/t1', null)).toMatchObject({ detail: true, split: { wide: true } });
    expect(resolveSplit(paper, tests)?.split.list).toBe('/tests');
    expect(sidePath(paper, resolveSplit(paper, tests))).toBe('/tests/detail');
    // Guruh ichidan ochilsa — guruhlar roʻyxati bilan.
    expect(resolveSplit(paper, null)?.split.list).toBe('/staff/groups');
    expect(sidePath(paper, resolveSplit(paper, null))).toBe(paper);
    // Yangi test — yolgʻiz sahifa.
    expect(resolveSplit('/tests/new', tests)).toBeNull();
    expect(resolveSplit('/staff/groups/g1/tests/new', tests)?.split.list).toBe('/staff/groups');
  });

  it('T-561: qarzdorlardan ochilgan karta — menyuda «Qarzdorlar»', () => {
    const debtors = SPLITS.find((s) => s.list === '/staff/debtors') ?? null;
    const card = `/staff/student/${SID}`;
    expect(sidePath(card, resolveSplit(card, debtors))).toBe('/staff/debtors/detail');
    expect(sidePath(card, resolveSplit(card, null))).toBe(card);
    expect(sidePath('/staff/debtors', resolveSplit('/staff/debtors', null))).toBe('/staff/debtors');
    for (const path of ['/staff/reports/revenue', '/staff/reports/attendance'])
      expect(resolveSplit(path, null)?.split).toMatchObject({ list: '/staff/reports', wide: true });
  });

  it('T-573: oʻquvchining `/tests` sahifasi roʻyxat + tafsilotga boʻlinmaydi', () => {
    const at = (path: string) =>
      SPLITS.filter((s) => s.list === path).flatMap((s) => s.roles ?? []);
    expect(at('/tests')).toEqual(['director', 'admin', 'teacher']);
    expect(at('/groups')).toEqual(['teacher']);
    expect(at('/attendance')).toEqual(['teacher']);
  });

  it('qidiruv → oʻquvchi: roʻyxat va qidiruv matni chapda qoladi, kartochka oʻngda', async () => {
    wide();
    const paths = fakeApi();
    render(<App webApp={appWebApp()} />);
    const side = await screen.findByRole('navigation', { name: 'Boʻlimlar' });
    fireEvent.click(
      [...side.querySelectorAll('button')].find((b) => b.textContent === t.stabs.students) ?? side,
    );
    // Tanlanmaguncha roʻyxat butun enda — jadval; boʻsh yarim ekran yoʻq.
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(screen.queryByText(t.split.pick)).toBeNull();
    const input = (await screen.findByPlaceholderText(t.search.placeholder)) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Ali' } });
    fireEvent.click(await screen.findByText('Ali Valiyev'));
    await waitFor(() => expect(paths).toContain(`/students/${SID}`));
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
    expect((screen.getByPlaceholderText(t.search.placeholder) as HTMLInputElement).value).toBe(
      'Ali',
    );
  });

  it('T-246: kompyuterda oʻquvchidan roʻyxatga, roʻyxatdan «Bugun»ga qaytiladi; boʻlim belgilangan', async () => {
    wide();
    fakeApi();
    render(<App webApp={appWebApp()} />);
    const side = await screen.findByRole('navigation', { name: 'Boʻlimlar' });
    const item = (name: string) =>
      [...side.querySelectorAll('button')].find((b) => b.textContent === name)!;
    expect(screen.queryByRole('button', { name: t.desk.back })).toBeNull();
    fireEvent.click(item(t.stabs.students));
    fireEvent.click(await screen.findByText('Ali Valiyev'));
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
    expect(item(t.stabs.students).getAttribute('aria-current')).toBe('page');

    fireEvent.click(item(t.stabs.students)); // faol boʻlim ham roʻyxatga qaytaradi
    expect(await screen.findByRole('table')).toBeTruthy();
    const back = () => fireEvent.click(screen.getByRole('button', { name: t.desk.back }));
    back();
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
    back();
    expect(await screen.findByRole('table')).toBeTruthy();
    back();
    await waitFor(() => expect(screen.queryByRole('button', { name: t.desk.back })).toBeNull());
    expect(item(t.stabs.today).getAttribute('aria-current')).toBe('page');
  });

  it('T-246: telefonda tabdan Telegram «Orqaga»si «Bugun»ga qaytaradi', async () => {
    narrow();
    fakeApi();
    const wa = appWebApp({ platform: 'android' });
    render(<App webApp={wa} />);
    fireEvent.click(await screen.findByRole('button', { name: t.stabs.students }));
    await screen.findByText('Ali Valiyev');
    expect(wa.BackButton.visible).toBe(true);
    act(() => wa.BackButton.click());
    await waitFor(() => expect(wa.BackButton.visible).toBe(false));
  });

  it('T-545: «Yana» → «Boshqa imkoniyatlar» → ichki sahifa: panel hamma joyda, «Orqaga» kelgan joyiga', async () => {
    narrow();
    fakeApi();
    const wa = appWebApp({ platform: 'android' });
    render(<App webApp={wa} />);
    const tab = (name: string) => screen.getByRole('button', { name });
    fireEvent.click(await screen.findByRole('button', { name: t.stabs.more }));
    // Kam ishlatiladigani ichkarida — «Yana» qisqa.
    await screen.findByText(t.staffMore.items.joinRequests);
    expect(screen.queryByText(t.staffMore.items.linkRequests)).toBeNull();
    fireEvent.click(await screen.findByText(t.staffMore.other));
    for (const key of ['studentView', 'leads'] as const)
      await screen.findByText(t.staffMore.items[key]);
    fireEvent.click(screen.getByText(t.staffMore.items.leads));
    await waitFor(() => expect(screen.queryByText(t.staffMore.items.studentView)).toBeNull());
    // Ichki sahifada ham panel bor, «Yana» belgilangan.
    expect(tab(t.stabs.more).getAttribute('aria-current')).toBe('page');
    act(() => wa.BackButton.click());
    await screen.findByText(t.staffMore.items.studentView);
    act(() => wa.BackButton.click());
    expect(await screen.findByText(t.staffMore.other)).toBeTruthy();
    fireEvent.click(tab(t.stabs.today));
    await waitFor(() => expect(wa.BackButton.visible).toBe(false));
  });

  it('T-545: «Boshqa imkoniyatlar» qidiruvi hamma ruxsatdagi boʻlimdan topadi', async () => {
    narrow();
    fakeApi();
    render(<App webApp={appWebApp({ platform: 'android' })} />);
    fireEvent.click(await screen.findByRole('button', { name: t.stabs.more }));
    fireEvent.click(await screen.findByText(t.staffMore.other));
    const input = await screen.findByPlaceholderText(t.staffMore.search);
    fireEvent.change(input, { target: { value: "yangi o'quvchi" } });
    expect(screen.getByText(t.staffMore.items.newStudent)).toBeTruthy();
    expect(screen.queryByText(t.staffMore.items.studentView)).toBeNull();
    // Menyuda turmaydigani ham topiladi.
    fireEvent.change(input, { target: { value: "bog'lanish" } });
    expect(screen.getByText(t.staffMore.items.linkRequests)).toBeTruthy();
    // Ruxsati yoʻq boʻlim nomi bilan ham chiqmaydi.
    fireEvent.change(input, { target: { value: t.staffMore.items.payroll } });
    expect(screen.getByText(t.staffMore.empty)).toBeTruthy();
  });

  it('T-545: menyu koʻchgani bir marta aytiladi', async () => {
    narrow();
    fakeApi();
    localStorage.removeItem('lg_menu_moved');
    render(<App webApp={appWebApp({ platform: 'android' })} />);
    await screen.findByText(t.staffMore.movedHint);
    fireEvent.click(screen.getByRole('button', { name: t.desk.close }));
    expect(screen.queryByText(t.staffMore.movedHint)).toBeNull();
    cleanup();
    render(<App webApp={appWebApp({ platform: 'android' })} />);
    await screen.findByRole('button', { name: t.stabs.more });
    expect(screen.queryByText(t.staffMore.movedHint)).toBeNull();
  });
});
