import type { ExcelImportView, OnlineTestView } from '@lg/contracts';
import { miniappMessages as t, testExcelMessages } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { EXCEL_VIEW } from './screens/teacher/excel-mock.js';
import {
  baseTest,
  CLOCK,
  json,
  openGroupTests,
  setupApi,
} from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

const m = t.excelImport;
const ID = EXCEL_VIEW.id;

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

const paper: OnlineTestView = {
  id: 'px',
  groupId: 'g1',
  targets: { groups: [{ id: 'g1', name: '9-A kimyo' }], students: [] },
  title: 'Kimyo 21-dekabr',
  date: '2026-12-21',
  mode: 'online',
  questionCount: 30,
  scale: 'percent',
  settings: { paper: 'marks' },
  sections: [],
  fileId: null,
  hasQuestions: false,
  keyVersion: 0,
  keyCount: 0,
  state: 'draft',
  audience: 6,
  published: false,
  unsentResults: false,
};

/** Soxta server: PATCH — oʻzgarishni qoʻllaydi, confirm — `after` holatini qaytaradi. */
function stub(first: Partial<ExcelImportView>, after: Partial<ExcelImportView> = {}) {
  let view: ExcelImportView = { ...EXCEL_VIEW, date: '2026-11-10', ...first };
  const base = setupApi({
    tests: [{ ...baseTest(), resultsCount: 0 }],
    preview: { matched: [], suggested: [], unmatched: [], importId: ID },
  });
  const inner = globalThis.fetch;
  const patch = (body: Record<string, unknown>) => {
    view = { ...view, ...('key' in body ? { needs: null } : {}), ...('title' in body ? body : {}) };
    return view;
  };
  const save = () => (view = { ...view, status: 'saved', testId: 'px', ...after });
  const analysis = { testId: 'px', attempts: 6, questions: [], hardest: [] };
  const routes: Record<string, (body: Record<string, unknown>) => unknown> = {
    [`GET /tests/excel/${ID}`]: () => view,
    [`PATCH /tests/excel/${ID}`]: patch,
    [`POST /tests/excel/${ID}/confirm`]: save,
    'GET /tests/px/online': () => paper,
    'GET /tests/px/analysis': () => analysis,
    'POST /tests/px/publish': () => ({}),
    'POST /tests/excel/forget': () => ({}),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    const hit = routes[`${method} ${path}`];
    if (!hit) return inner(url, init);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    base.push({ method, path, body });
    return json(200, hit(body));
  });
  return base;
}

function openFromBot(...args: Parameters<typeof stub>) {
  const calls = stub(...args);
  const wa = appWebApp({ startParam: `imp_${ID}` });
  render(<App webApp={wa} clock={CLOCK} />);
  return { calls, wa };
}
const bodies = (calls: ReturnType<typeof stub>, method: string, end = '') =>
  calls.filter((c) => c.method === method && c.path === `/tests/excel/${ID}${end}`);
const mainText = (wa: ReturnType<typeof appWebApp>, text: string) =>
  waitFor(() => expect(wa.MainButton.params.text).toBe(text));

describe('T-586 Excel fayldagi natijalarni koʻrib chiqish', () => {
  it('botdagi havola faylni ochadi; taklif hal qilinmaguncha saqlanmaydi, keyin test sahifasi', async () => {
    const none = { matched: [], suggested: [], unmatched: [] };
    const { calls, wa } = openFromBot({}, { preview: none });
    expect(await screen.findByText(`${t.testImport.review} · 2`)).toBeTruthy();
    await mainText(wa, t.testImport.resolveFirst.replace('{n}', '2'));
    expect(wa.MainButton.params.is_active).toBe(false);
    const yes = () => screen.getAllByRole('button', { name: t.testImport.accept });
    await userEvent.click(yes()[0]!);
    await userEvent.click(screen.getByRole('button', { name: t.testImport.reject }));
    await mainText(wa, t.testScores.save.replace('{n}', '7'));
    act(() => wa.MainButton.click());

    // Exceldan kelgan test: ochish/yopish yoʻq, faqat ota-onalarga yuborish — soʻrab
    await mainText(wa, t.paperTest.send);
    expect(bodies(calls, 'POST', '/confirm').map((c) => c.body)).toEqual([
      { accept: [9], picks: [], reject: [] },
    ]);
    expect(await screen.findByText(t.paperTest.unsent)).toBeTruthy();
    expect(screen.queryByText(t.onlineTeacher.fileLabel)).toBeNull();
    act(() => wa.MainButton.click());
    const sheet = await screen.findByRole('dialog');
    expect(calls.some((c) => c.path === '/tests/px/publish')).toBe(false);
    await userEvent.click(within(sheet).getByRole('button', { name: t.paperTest.send }));
    await waitFor(() => expect(calls.some((c) => c.path === '/tests/px/publish')).toBe(true));
  });

  it('saqlangach qolgan qatorlar yoʻqolmaydi: shu sahifada koʻrinadi', async () => {
    const preview = { ...EXCEL_VIEW.preview, suggested: [] };
    const { wa } = openFromBot({ preview }, { preview: { ...preview, matched: [] } });
    await mainText(wa, t.testScores.save.replace('{n}', '6'));
    act(() => wa.MainButton.click());
    expect(await screen.findByText(m.savedLeft)).toBeTruthy();
    expect(screen.getByText('Ketmonov Anvar')).toBeTruthy();
    await mainText(wa, m.openTest);
  });

  it('BR-35 eslab qolingan qator: bosilsa unutiladi va yana soʻraladi; «Yoʻq» — yozilmaydi', async () => {
    const [first, ...rest] = EXCEL_VIEW.preview.matched;
    const file = { name: 'Eski Yozuv', code: 101 };
    const remembered = { ids: [ID], rawIdentifier: file.name, file, why: 'name' as const };
    const preview = {
      ...EXCEL_VIEW.preview,
      suggested: [],
      matched: [{ ...first!, remembered }, ...rest],
    };
    const { calls, wa } = openFromBot({ preview });
    await mainText(wa, t.testScores.save.replace('{n}', '6'));
    await userEvent.click(screen.getByRole('button', { name: new RegExp(first!.studentName) }));
    expect(await screen.findByText(`${t.testImport.review} · 1`)).toBeTruthy();
    await mainText(wa, t.testImport.resolveFirst.replace('{n}', '1'));
    const forgot = () => calls.filter((c) => c.path === '/tests/excel/forget').map((c) => c.body);
    await waitFor(() => expect(forgot()).toEqual([{ ids: [ID] }]));
    await userEvent.click(screen.getByRole('button', { name: t.testImport.reject }));
    await mainText(wa, t.testScores.save.replace('{n}', '5'));
    expect(screen.getByText(new RegExp(t.testImport.rejected))).toBeTruthy();
  });

  it('BR-35 faylda boshqacha yozilgan: izohi koʻrinadi, bosib «Yoʻq» deyilsa yozilmaydi', async () => {
    const [first, ...rest] = EXCEL_VIEW.preview.matched;
    const check = { rawIdentifier: 'Faylcha Yozuv', code: 101, why: 'name' as const };
    const preview = {
      ...EXCEL_VIEW.preview,
      suggested: [],
      matched: [{ ...first!, check }, ...rest],
    };
    const { calls, wa } = openFromBot({ preview });
    await mainText(wa, t.testScores.save.replace('{n}', '6'));
    const note = t.testImport.fromFile.replace('{raw}', 'Faylcha Yozuv, 101');
    expect(screen.getByText(note, { exact: false })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: new RegExp(first!.studentName) }));
    expect(await screen.findByText(t.testImport.whyName)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: t.testImport.reject }));
    await mainText(wa, t.testScores.save.replace('{n}', '5'));
    act(() => wa.MainButton.click());
    await waitFor(() =>
      expect(bodies(calls, 'POST', '/confirm').map((c) => c.body)).toEqual([
        { accept: [], picks: [], reject: [first!.rowNumber] },
      ]),
    );
    expect(calls.some((c) => c.path === '/tests/excel/forget')).toBe(false);
  });

  it('nomi maydondan chiqilganda saqlanadi; kelajakdagi sana qabul qilinmaydi', async () => {
    const { calls } = openFromBot({});
    await userEvent.click(await screen.findByRole('button', { name: m.change }));
    const name = screen.getByLabelText(m.name);
    fireEvent.change(name, { target: { value: 'Alkanlar' } });
    fireEvent.blur(name);
    await waitFor(() =>
      expect(bodies(calls, 'PATCH').map((c) => c.body)).toEqual([{ title: 'Alkanlar' }]),
    );
    const date = screen.getByLabelText<HTMLInputElement>(m.date);
    fireEvent.change(date, { target: { value: '2027-01-05' } });
    fireEvent.blur(date);
    // Kompyuterda sana ilovaning oʻz yozuvida (kk.oo.yyyy).
    expect(date.value).toBe('10.11.2026');
    expect(bodies(calls, 'PATCH')).toHaveLength(1);
  });

  it('kalit yoʻq boʻlsa soʻraladi; guruh noaniq boʻlsa tanlanadi', async () => {
    const { calls, wa } = openFromBot({ needs: 'key', kind: 'answers' });
    fireEvent.change(await screen.findByLabelText(m.keyTitle), { target: { value: 'abcd ' } });
    await mainText(wa, m.saveKey);
    act(() => wa.MainButton.click());
    await waitFor(() => expect(bodies(calls, 'PATCH')[0]?.body).toEqual({ key: 'abcd' }));
    expect(await screen.findByText(`${t.testImport.review} · 2`)).toBeTruthy();
    cleanup();

    const group = openFromBot({ needs: 'group', groups: [] });
    await userEvent.click(await screen.findByText(m.allGroups));
    await waitFor(() =>
      expect(bodies(group.calls, 'PATCH')[0]?.body).toEqual({ groupIds: ['g1', 'g2'] }),
    );
  });

  it('shu fayl avval saqlangan — yangi test yoʻq, eskisi ochiladi', async () => {
    const { wa } = openFromBot({ duplicateOf: { testId: 'px', title: 'Kimyo' } });
    expect(await screen.findByText(m.duplicate.replace('{title}', 'Kimyo'))).toBeTruthy();
    await mainText(wa, m.openTest);
    act(() => wa.MainButton.click());
    expect(await screen.findByText(t.paperTest.table)).toBeTruthy();
  });

  it('ilovada «Excel fayldan yuklash»: savolli fayl ham shu sahifada davom etadi', async () => {
    stub({ notes: ['VARIANTS_UNKNOWN'] });
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    await openGroupTests();
    await userEvent.click(await screen.findByText('Mock IELTS — Reading'));
    await screen.findByText(t.testImport.open);
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    fireEvent.change(input!, { target: { files: [new File(['x'], 'natija.xlsx')] } });
    expect(await screen.findByText(testExcelMessages.notes.VARIANTS_UNKNOWN)).toBeTruthy();
  });
});
