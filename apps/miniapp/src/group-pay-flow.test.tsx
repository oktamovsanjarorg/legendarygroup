import { errorMessages, miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { appWebApp, narrow } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

// Sahifa kodi oldindan yuklanadi: sekin CI da birinchi test shuni kutib qolmasin
beforeAll(() => import('./bundles/staff.js'), 30_000);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const admin = {
  id: 'u1',
  fullName: 'Admin',
  phone: '+998901112233',
  roles: ['admin'],
  activeRole: 'admin',
};
const GROUPS = [
  { id: 'g1', name: 'MAT-1' },
  { id: 'g2', name: 'ENG-2' },
];
const LIST = {
  group: { id: 'g1', name: 'MAT-1' },
  period: '2026-11',
  rows: [
    {
      studentId: 's1',
      fullName: 'Aziz Toʻlagan',
      code: 10001,
      phone: null,
      due: '400000',
      paid: '400000',
      status: 'paid',
      toClose: '0',
      olderDebt: '0',
      debtPeriods: [],
      advance: '0',
      paidUntil: '2026-11-30',
      overdueDays: 0,
    },
    {
      studentId: 's2',
      fullName: 'Vali Qarzdor',
      code: 10002,
      phone: null,
      due: '400000',
      paid: '0',
      status: 'unpaid',
      toClose: '800000',
      olderDebt: '400000',
      debtPeriods: ['2026-10', '2026-11'],
      advance: '0',
      paidUntil: null,
      overdueDays: 21,
    },
    {
      studentId: 's3',
      fullName: 'Erta Toʻlagan',
      code: 10003,
      phone: null,
      due: '0',
      paid: '0',
      status: 'none',
      toClose: '0',
      olderDebt: '0',
      debtPeriods: [],
      advance: '600000',
      paidUntil: null,
      overdueDays: 0,
    },
  ],
  totals: { paidCount: 1, billedCount: 2, debtorCount: 1, collected: '400000' },
};

const month = (period: string, last: string, toClose: string, billed: boolean) => ({
  period,
  from: `${period}-01`,
  until: `${period}-${last}`,
  billed,
  left: '400000',
  toClose,
});
/** Server hisobi: qarzdorda ikki oy, toʻlaganida faqat oldindan oylar. */
const preview = (debt: boolean, amount: string) => ({
  debt: debt ? '800000' : '0',
  parts: [],
  advance: '0',
  coverage: {
    from: '2026-10-01',
    until: amount === '0' ? null : '2026-11-30',
    paidUntil: debt ? null : '2026-11-30',
    monthlyPrice: '400000',
    months: debt
      ? [month('2026-10', '31', '400000', true), month('2026-11', '30', '800000', true)]
      : [month('2026-12', '31', '400000', false)],
  },
});
const enrollment = (startDate: string) => ({
  id: 'e2',
  studentId: 's2',
  group: { id: 'g1', name: 'MAT-1' },
  startDate,
  endDate: null,
  endReason: null,
  discountPercent: null,
  state: 'active',
  freezes: [],
});
const PAYMENT = {
  id: 'p9',
  studentId: 's1',
  amount: '400000',
  method: 'card',
  paidAt: '2026-11-05T07:00:00.000Z',
  receiptNumber: 'LG-2026-000009',
  allocations: [],
  advance: '0',
  coversFrom: '2026-11-01',
  coversUntil: '2026-11-30',
  createdAt: '2026-11-05T07:00:00.000Z',
};
const student = (id: string) => ({
  id,
  code: 1,
  fullName: 'X',
  phone: null,
  archivedAt: null,
  guardians: [],
});

const GETS: Record<string, unknown> = {
  '/auth/telegram': { next: 'done', accessToken: 't', user: admin },
  '/groups?status=current': GROUPS,
  '/assistant/status': { enabled: true },
  '/students/s1/enrollments': [{ ...enrollment('2026-09-03'), id: 'e1', studentId: 's1' }],
  '/students/s3/enrollments': [],
  '/billing/invoices?studentId=s1&limit=100': [],
  '/billing/payments?studentId=s1&limit=100': [
    PAYMENT,
    { ...PAYMENT, id: 'p8', amount: '390000', cancelled: true },
  ],
};
const PERMS = ['payment.create', 'billing.view', 'student.view', 'student.manage'];

interface Options {
  /** Birinchi toʻlovlarga javob; tugasa — muvaffaqiyat. */
  fails?: (() => Response)[];
  permissions?: string[];
  /** Kelgan kunni saqlashga javob. */
  dates?: () => Response;
}

function stub({ fails = [], permissions = PERMS, dates }: Options = {}) {
  const queue = [...fails];
  let start = '2026-10-01';
  const calls: { method: string; path: string; body: unknown; key: string | null }[] = [];
  const get = (path: string): Response => {
    if (path === '/auth/me') return json(200, { ...admin, permissions });
    if (path in GETS) return json(200, GETS[path]);
    if (path === '/students/s2/enrollments') return json(200, [enrollment(start)]);
    if (path.startsWith('/billing/group-payments?')) return json(200, LIST);
    if (path.startsWith('/billing/payments/preview?')) {
      const q = new URLSearchParams(path.split('?')[1]);
      return json(200, preview(q.get('studentId') === 's2', q.get('amount') ?? '0'));
    }
    if (path.startsWith('/billing/ledger/'))
      return json(200, { balance: '0', billingPending: false, paidMonths: null });
    const id = /^\/students\/(s\d)$/.exec(path)?.[1];
    return id ? json(200, student(id)) : json(404, { code: 'NOT_FOUND' });
  };
  const post = (path: string, body: { startDate?: string } | null): Response => {
    if (path === '/assistant/chat')
      return json(200, { reply: 'Qarzi bor.', actions: [{ screen: 'pay', studentId: 's2' }] });
    if (path === '/billing/payments')
      return queue.shift()?.() ?? json(201, { ...PAYMENT, receiptNumber: 'LG-2026-000042' });
    if (path === '/billing/enrollments/e2/dates' && dates) return dates();
    if (path === '/billing/enrollments/e2/dates') start = body?.startDate ?? start;
    return json(200, {
      months: [{ period: '2026-10', before: '400000', after: '0' }],
      debt: { before: '800000', after: '400000' },
      advance: { before: '0', after: '0' },
      repriced: false,
    });
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(String(init.body)) as { startDate?: string }) : null;
    const key = new Headers(init?.headers).get('idempotency-key');
    calls.push({ method, path, body, key });
    return method === 'GET' || path === '/auth/telegram' ? get(path) : post(path, body);
  });
  return calls;
}

const openPage = async (o?: Options) => {
  const calls = stub(o);
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
  await screen.findByText('Vali Qarzdor');
  return {
    calls,
    wa,
    posts: () => calls.filter((c) => c.path === '/billing/payments' && c.method === 'POST'),
  };
};
const c = t.payPanel;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const PAY = `${t.groupPay.pay}: Vali Qarzdor`;
const dialog = () => screen.findByRole('dialog', { name: c.label });
const take = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Toʻlov olish/ });
const ready = () => waitFor(() => expect(take().disabled).toBe(false));
const openPay = async () => {
  press(PAY);
  await dialog();
  await waitFor(() => take());
  await ready();
};

describe('T-560 Toʻlovlar: roʻyxat', () => {
  it('birinchi guruh va joriy oy; toʻlamagan (nega) va toʻlagan (qaysi kungacha) alohida', async () => {
    const { calls } = await openPage();
    const list = calls.find((x) => x.path.startsWith('/billing/group-payments?'));
    expect(list?.path).toContain('groupId=g1');
    expect(list?.path).toContain('period=2026-11');
    expect(screen.getByText('1/2')).toBeTruthy();
    expect(screen.getByText('Toʻlamagan · 1')).toBeTruthy();
    expect(screen.getByText('oktabr va noyabr uchun')).toBeTruthy();
    expect(screen.getByText('30-noyabrgacha')).toBeTruthy();
    const names = screen
      .getAllByText(/^(Aziz Toʻlagan|Vali Qarzdor|Erta Toʻlagan)$/)
      .map((e) => e.textContent);
    expect(names).toEqual(['Vali Qarzdor', 'Aziz Toʻlagan', 'Erta Toʻlagan']);
    expect(screen.getAllByRole('button', { name: /^Toʻladi: / })).toHaveLength(1);
  });

  it('T-240: hisobsiz oʻquvchi — avansi koʻrinadi; «Toʻlov» keyingi oyni taklif qiladi', async () => {
    await openPage();
    expect(screen.getByText(/^oldindan 600/)).toBeTruthy();
    press(`${t.groupPay.payAny}: Erta Toʻlagan`);
    await dialog();
    await waitFor(() => expect(take().textContent).toMatch(/400.000/));
    expect(screen.getByText('dekabr uchun')).toBeTruthy();
  });
});

describe('T-560 «Toʻladi» oynasi (BR-11, BR-12)', () => {
  it('qarz summasi tayyor; tugma — tasdiq; bitta toʻlov; chek; «Orqaga» roʻyxatga', async () => {
    const { posts, wa } = await openPage();
    await openPay();
    expect(take().textContent).toMatch(/800.000/);
    expect(posts()).toHaveLength(0);
    fireEvent.click(take());
    fireEvent.click(take()); // takror bosish
    expect(await screen.findByText(/LG-2026-000042/)).toBeTruthy();
    expect(posts()).toHaveLength(1);
    expect(posts()[0]?.body).toEqual({ studentId: 's2', amount: '800000', method: 'cash' });
    expect(posts()[0]?.key).toBeTruthy();
    act(() => wa.BackButton.click());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { name: t.groupPay.title })).toBeTruthy();
  });

  it('internet uzildi: oyna yopilib qayta ochilsa ham oʻsha kalit; oʻtgach — yangisi', async () => {
    const offline = () => {
      throw new TypeError('network');
    };
    const { posts } = await openPage({ fails: [offline] });
    for (const n of [1, 2, 3]) {
      await openPay();
      fireEvent.click(take());
      await waitFor(() => expect(posts()).toHaveLength(n));
      if (n === 1) await screen.findByText(c.lostAnswer);
      else await screen.findByText(/LG-2026-000042/);
      fireEvent.keyDown(window, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
    const [a, b, d] = posts().map((x) => x.key);
    expect(b).toBe(a);
    expect(d).not.toBe(a);
  });

  it('BR-11: javob yoʻqoldi — summa joyida, sababi aytiladi, qayta bosish oʻsha kalit bilan', async () => {
    const { posts } = await openPage({ fails: [() => json(502, { code: 'HTTP_ERROR' })] });
    await openPay();
    fireEvent.click(take());
    expect(await screen.findByText(c.lostAnswer)).toBeTruthy();
    expect(take().textContent).toContain('800');
    expect(take().disabled).toBe(false);
    fireEvent.click(take());
    await screen.findByText(/LG-2026-000042/);
    expect(posts()[1]).toEqual(posts()[0]);
  });

  it('avvalgi urinish yozilib qolgan (kalit band): nima boʻlgani aytiladi, kalit yangilanadi', async () => {
    const { posts } = await openPage({
      fails: [() => json(422, { code: 'IDEMPOTENCY_CONFLICT' })],
    });
    await openPay();
    fireEvent.click(take());
    expect(await screen.findByText(c.maybeSaved)).toBeTruthy();
    await ready();
    fireEvent.click(take());
    await screen.findByText(/LG-2026-000042/);
    expect(posts()[1]?.key).not.toBe(posts()[0]?.key);
  });

  it('oʻtgan kun tanlansa — shu kunning tush payti yuboriladi; kelajak yopiq', async () => {
    const { posts } = await openPage();
    await openPay();
    press(/^Bugun, .*: /);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '30-noyabr' }).disabled).toBe(
      true,
    );
    press('5-noyabr');
    press(c.pickDay);
    await ready();
    fireEvent.click(take());
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0]?.body).toMatchObject({ paidAt: '2026-11-05T07:00:00.000Z' });
  });
});

describe('T-560 kelgan kunni oynadan tuzatish (BR-51)', () => {
  const toStart = async (o?: Options) => {
    const page = await openPage(o);
    await openPay();
    press(`1-oktabr: ${c.change}`);
    expect(await screen.findByText(c.whenCame)).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByLabelText(t.staffKit.nextMonth));
    press('1-noyabr');
    await screen.findByRole('button', { name: /^Saqlash · qarz 400.000/ });
    return page;
  };

  it('eski va yangi hisob → «Saqlash · qarz …» → oʻsha oyna, «Yangilandi»', async () => {
    const { calls } = await toStart();
    expect(screen.getByText('Oktabr hisobi')).toBeTruthy();
    expect(screen.getByText('Jami qarz')).toBeTruthy();
    press(/^Saqlash · qarz/);
    expect(await screen.findByText(c.updated)).toBeTruthy();
    expect(screen.getByText('1-noyabr')).toBeTruthy();
    expect(calls.find((x) => x.path === '/billing/enrollments/e2/dates')?.body).toEqual({
      startDate: '2026-11-01',
      endDate: null,
      expected: [{ period: '2026-10', after: '0' }],
    });
  });

  it('409: hisob oʻzgargan yoki oy yopilgan — shu oynada tushunarli aytiladi', async () => {
    await toStart({ dates: () => json(409, { code: 'DATES_CHANGED' }) });
    press(/^Saqlash · qarz/);
    expect((await screen.findByRole('alert')).textContent).toBe(errorMessages.DATES_CHANGED);
    cleanup();
    await toStart({
      dates: () => json(409, { code: 'DATE_IN_CLOSED_MONTH', details: { period: '2026-10' } }),
    });
    press(/^Saqlash · qarz/);
    expect((await screen.findByRole('alert')).textContent).toMatch(/oktabr.*yopilgan/i);
  });

  it('«Orqaga» avval kalendarni, keyin oynani yopadi', async () => {
    const { wa } = await openPage();
    await openPay();
    press(`1-oktabr: ${c.change}`);
    act(() => wa.BackButton.click());
    expect(screen.queryByText(c.whenCame)).toBeNull();
    expect(screen.getByRole('dialog')).toBeTruthy();
    act(() => wa.BackButton.click());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('`student.manage` yoʻq — «Oʻzgartirish» faqat toʻlagan kunida', async () => {
    await openPage({ permissions: PERMS.filter((x) => x !== 'student.manage') });
    await openPay();
    await screen.findByText('1-oktabr');
    expect(screen.queryByRole('button', { name: /^1-oktabr/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Bugun, / })).toBeTruthy();
  });
});

describe('T-560 toʻlagan oʻquvchi', () => {
  it('qaysi kungacha, kelgan kuni, toʻlovlari (bekor qilingani yoʻq), oldindan toʻlov', async () => {
    await openPage();
    fireEvent.click(screen.getByText('Aziz Toʻlagan'));
    const box = within(await dialog());
    expect(await box.findByText('30-noyabrgacha')).toBeTruthy();
    expect(await box.findByText('5-noyabr · karta · noyabr uchun')).toBeTruthy();
    expect(box.queryByText(/390/)).toBeNull();
    expect(box.getByText('3-sentabr')).toBeTruthy();
    press(c.prepay);
    await waitFor(() => expect(take().textContent).toMatch(/400.000/));
  });
});

describe('T-578: toʻlov alohida sahifada (AI yordamchidan)', () => {
  it('pastda «Asosiy» va «Toʻlov olish», menyu yoʻq; toʻlov olingach — «Tayyor»', async () => {
    stub();
    narrow();
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    const tap = async (name: string | RegExp) =>
      fireEvent.click(await screen.findByRole('button', { name }));
    await tap(t.stabs.more);
    fireEvent.click(await screen.findByText(t.staffMore.other));
    fireEvent.click(await screen.findByText(t.staffMore.items.assistant));
    await tap(t.assistant.suggestions[0]!);
    await tap(new RegExp(t.assistant.open.pay));
    await waitFor(() => expect(wa.MainButton.params.text).toMatch(/^Toʻlov olish.*800/));
    const alone = () => {
      expect(screen.getByRole('button', { name: t.bottomNav.home })).toBeTruthy();
      expect(screen.queryByRole('button', { name: t.stabs.more })).toBeNull();
    };
    alone();
    await ready();
    fireEvent.click(take());
    expect(await screen.findByText(/LG-2026-000042/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: t.staffPay.finish })).toHaveLength(1);
    alone();
  });
});
