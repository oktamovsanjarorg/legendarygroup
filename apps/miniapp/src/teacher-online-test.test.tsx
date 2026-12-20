import type { OnlineTestView, TestAnalysisView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import {
  applyTemplate,
  keyCells,
  keyText,
  toCreateRequest,
  writtenText,
} from './data/teacher-online-map.js';
import { appWebApp } from './test-webapp.js';
import { CLOCK, json, setupApi } from './teacher-flow-helpers.test-util.js';

const m = t.onlineTeacher;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const view = (over: Partial<OnlineTestView> = {}): OnlineTestView => ({
  id: 'ot1',
  groupId: 'g1',
  title: '5-mavzu',
  date: '2026-11-16',
  mode: 'online',
  questionCount: 5,
  scale: 'percent',
  settings: { variants: 4, timeLimitMin: 20 },
  sections: [],
  fileId: null,
  keyVersion: 0,
  keyCount: 0,
  state: 'draft',
  ...over,
});
const analysis: TestAnalysisView = {
  testId: 'ot1',
  attempts: 3,
  questions: [3, 5, 1, 2, 4].map((q, i) => ({
    q,
    void: false,
    correctPct: i * 20,
    blankPct: 10,
    discrimination: null,
    options: {},
  })),
  hardest: [3, 5, 1, 2, 4],
};

/** Mavjud ustoz stub'i ustiga onlayn test yo'llari. */
function stubOnline() {
  const calls = setupApi({ tests: [] });
  const base = globalThis.fetch;
  let test = view();
  const routes: Record<string, (b: unknown) => Response> = {
    'POST /tests/online': () => json(201, test),
    'GET /tests/ot1/online': () => json(200, test),
    'GET /tests/ot1/key': () =>
      json(200, { testId: 'ot1', keyVersion: 0, answers: [null, null, null, null, null] }),
    'PUT /tests/ot1/key': () => {
      test = { ...test, keyCount: 5, keyVersion: 1 };
      return json(200, test);
    },
    'POST /tests/ot1/open': () => {
      test = { ...test, state: 'open' };
      return json(201, test);
    },
    'GET /tests/ot1/analysis': () => json(200, analysis),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    const hit = routes[`${method} ${path}`];
    if (!hit) return base(url, init);
    calls.push({ method, path, body });
    return hit(body);
  });
  return calls;
}

describe('T-274 ustoz onlayn testi: yaratish → kalit → ochish → sahifa', () => {
  it('toʻliq oqim', async () => {
    const calls = stubOnline();
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    await userEvent.click(await screen.findByRole('button', { name: t.tabs.groups }));
    await userEvent.click(await screen.findByText('IELTS B2'));
    await userEvent.click(await screen.findByText(t.groups.tests));
    await waitFor(() =>
      expect(wa.SecondaryButton.params).toMatchObject({ text: m.newOnline, is_visible: true }),
    );
    act(() => wa.SecondaryButton.click());

    await screen.findByText(m.createTitle);
    expect(wa.MainButton.params.is_active).toBe(false);
    await userEvent.type(screen.getByLabelText(m.name), '5-mavzu');
    await userEvent.type(screen.getByLabelText(m.questions), '5');
    await waitFor(() =>
      expect(wa.MainButton.params).toMatchObject({ text: m.continue, is_active: true }),
    );
    act(() => wa.MainButton.click());
    await screen.findByText(m.keyTitle);
    expect(calls.find((c) => c.path === '/tests/online')?.body).toMatchObject({
      groupId: 'g1',
      title: '5-mavzu',
      date: '2026-11-16',
      questionCount: 5,
      settings: { variants: 4 },
    });

    await userEvent.type(screen.getByLabelText(m.keyLabel), 'abcda');
    expect(
      screen.getByText(m.keyPreview.replace('{done}', '5').replace('{total}', '5')),
    ).toBeTruthy();
    await waitFor(() =>
      expect(wa.MainButton.params).toMatchObject({ text: m.saveAndOpen, is_active: true }),
    );
    act(() => wa.MainButton.click());

    expect(await screen.findByText(m.hardest)).toBeTruthy();
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ text: 'abcda' });
    expect(calls.some((c) => c.path === '/tests/ot1/open')).toBe(true);
    expect(screen.getByText(m.open)).toBeTruthy();
    expect(screen.getByText(m.questionRow.replace('{q}', '3'))).toBeTruthy();
    await waitFor(() => expect(wa.MainButton.params.text).toBe(m.closeTest));
  });
});

describe('T-274 yordamchilar', () => {
  const form = {
    title: ' Test ',
    questions: '30',
    variants: '5' as const,
    timeLimit: '',
    closesAt: '',
    template: 'simple' as const,
    written: '',
  };
  it('forma → soʻrov', () => {
    expect(toCreateRequest(form, 'g1', '2026-11-16')).toMatchObject({
      title: 'Test',
      questionCount: 30,
      settings: { variants: 5 },
    });
    expect(toCreateRequest({ ...form, questions: '0' }, 'g1', '2026-11-16')).toBeNull();
    expect(toCreateRequest({ ...form, timeLimit: '700' }, 'g1', '2026-11-16')).toBeNull();
    expect(
      toCreateRequest(
        { ...form, timeLimit: '45', closesAt: '2026-11-16T18:00' },
        'g1',
        '2026-11-16',
      )?.settings,
    ).toMatchObject({ timeLimitMin: 45, closesAt: '2026-11-16T18:00:00+05:00' });
  });
  it('kalit katakchalari va saqlangan kalit matni', () => {
    expect(keyCells('ab-d', 5, 4)).toEqual(['a', 'b', null, 'd', null]);
    expect(
      keyText({
        testId: 'x',
        keyVersion: 1,
        answers: [{ t: 'choice', v: 'a' }, null, { t: 'choice', v: 'c' }],
      }),
    ).toBe('1a 3c');
  });
});

describe('T-280 shablon va yozma savollar (F-07)', () => {
  const base = {
    title: 'DTM sinov',
    questions: '90',
    variants: '4' as const,
    timeLimit: '',
    closesAt: '',
    template: 'dtm' as const,
    written: '',
  };

  it('DTM shabloni: 3.1 / 2.1 / 1.1 ball bloklar va dtm189 shkala', () => {
    const req = toCreateRequest(base, 'g1', '2026-12-19');
    expect(req?.scale).toBe('dtm189');
    expect(req?.sections?.map((s) => [s.from, s.to, s.pointsMilli])).toEqual([
      [1, 30, '3100'],
      [31, 60, '2100'],
      [61, 90, '1100'],
    ]);
  });

  it('shablon tanlansa savollar soni va yozma almashadi; oddiyda bloklar yoʻq', () => {
    const f = applyTemplate({ ...base, template: 'simple', title: 'x' }, 'dtm');
    expect(f).toMatchObject({ template: 'dtm', questions: '90', title: 'x' });
    expect(
      toCreateRequest({ ...base, template: 'simple', questions: '25' }, 'g1', 'd'),
    ).toMatchObject({
      scale: 'percent',
    });
    expect(
      toCreateRequest({ ...base, template: 'simple', questions: '25' }, 'g1', 'd')?.sections,
    ).toBeUndefined();
  });

  it('yozma savollar soni sozlamaga tushadi; savollardan kam boʻlishi shart', () => {
    const ok = toCreateRequest(
      { ...base, template: 'simple', questions: '30', written: '5' },
      'g1',
      'd',
    );
    expect(ok?.settings?.writtenCount).toBe(5);
    expect(toCreateRequest({ ...base, questions: '30', written: '30' }, 'g1', 'd')).toBeNull();
  });

  it('yozma kalit matni: faqat yozma savollar, raqam va matn', () => {
    const text = writtenText(
      {
        testId: 't',
        keyVersion: 1,
        answers: [
          { t: 'choice', v: 'a' },
          { t: 'numeric', v: '12,5' },
          { t: 'text', any: ['Navoiy', 'Navoi'] },
        ],
      },
      2,
    );
    expect(text).toBe('2: 12,5\n3: Navoiy | Navoi');
  });
});
