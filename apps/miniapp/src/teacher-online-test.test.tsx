import type { OnlineTestView, TeacherTestItem, TestAnalysisView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { keyCells, keyText, writtenText } from './data/teacher-online-map.js';
import { AUDIENCE, CLOCK, json, setupApi } from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

vi.mock('./data/upload.js', () => ({
  uploadFile: async () => ({ id: 'f1' }),
}));

const m = t.onlineTeacher;
const n = t.newTest;
const w = t.testWhom;

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const view = (over: Partial<OnlineTestView> = {}): OnlineTestView => ({
  id: 'ot1',
  groupId: null,
  targets: { groups: AUDIENCE.groups.map(({ id, name }) => ({ id, name })), students: [] },
  title: '5-mavzu',
  date: '2026-11-16',
  mode: 'online',
  questionCount: 5,
  scale: 'percent',
  settings: { variants: 4 },
  sections: [],
  fileId: 'f1',
  hasQuestions: false,
  keyVersion: 1,
  keyCount: 5,
  state: 'open',
  audience: 3,
  published: false,
  unsentResults: false,
  ...over,
});
const analysis: TestAnalysisView = {
  testId: 'ot1',
  attempts: 2,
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

const listItem = (x: OnlineTestView): TeacherTestItem => ({
  id: x.id,
  title: x.title,
  date: x.date,
  mode: 'online',
  state: x.state,
  opensAt: null,
  closesAt: null,
  questionCount: x.questionCount,
  groups: x.targets.groups,
  students: 0,
  audience: x.audience,
  submitted: 2,
  averagePercent: null,
});

type Call = { method: string; path: string; body: unknown };

/** Mavjud ustoz stub'i ustiga onlayn test yoʻllari; `answers` — baʼzi javoblarni almashtirish. */
function stubOnline(initial?: OnlineTestView, answers: Record<string, () => Response> = {}) {
  const calls: Call[] = setupApi({ tests: [] });
  const base = globalThis.fetch;
  let test = initial ?? view();
  const set = (over: Partial<OnlineTestView>, status = 200) => {
    test = { ...test, ...over };
    return json(status, test);
  };
  const routes: Record<string, () => Response> = {
    'GET /tests/mine': () => json(200, initial ? [listItem(test)] : []),
    'POST /tests/online': () => json(201, test),
    'PUT /tests/ot1/online': () => set({ state: 'open', audience: 3 }),
    'GET /tests/ot1/online': () => json(200, test),
    'GET /tests/ot1/key': () =>
      json(200, {
        testId: 'ot1',
        keyVersion: 1,
        answers: [...'abcda'].map((v) => ({ t: 'choice', v })),
      }),
    'PUT /tests/ot1/key': () => set({ keyVersion: 2 }),
    'POST /tests/ot1/close': () => set({ state: 'closed' }, 201),
    'PUT /tests/ot1/targets': () => set({}),
    'GET /tests/ot1/analysis': () => json(200, analysis),
    ...answers,
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    const hit = routes[`${method} ${path}`];
    if (!hit) return base(url, init);
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : null });
    return hit();
  });
  return calls;
}

/** «Testlar» → «Yangi test» yoki (test berilsa) roʻyxatdagi oʻsha test. */
const open = async (...stub: Parameters<typeof stubOnline>) => {
  const calls = stubOnline(...stub);
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  // Birinchi testda boʻlaklar sovuq yuklanadi — CI yuklamasida 5 s yetmaydi.
  const tests = await screen.findByRole('button', { name: t.tabs.tests }, { timeout: 15_000 });
  await userEvent.click(tests);
  const next = stub[0] ? '5-mavzu' : t.testsHub.new;
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(next, 'u') }));
  const button = async (text: string) => {
    await waitFor(() => expect(wa.MainButton.params.text).toBe(text));
    return wa.MainButton.params;
  };
  const press = async (text: string) => {
    expect((await button(text)).is_active).toBe(true);
    act(() => wa.MainButton.click());
  };
  return { calls, wa, button, press };
};

const pickFile = async () => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('fayl input yoʻq');
  await userEvent.upload(input, new File(['x'], 'Kasrlar.pdf', { type: 'application/pdf' }));
  await screen.findByText('Kasrlar.pdf');
};

describe('T-535 «Yangi test»: guruhga kirmasdan, bitta sahifada', () => {
  it('Testlar → Yangi test → nom, fayl, javoblar → ikki guruh → bitta soʻrov bilan yuborish', async () => {
    const { calls, press, button } = await open();

    // Tugmaning oʻzi nima yetishmayotganini aytadi
    expect((await button(n.needName)).is_active).toBe(false);
    await userEvent.type(screen.getByLabelText(n.name), '5-mavzu: kasrlar');
    await button(n.needFile);
    await pickFile();
    await button(n.needAnswers);
    await userEvent.type(screen.getByLabelText(n.answers), '1a 2c 4d');
    expect(screen.getByText(n.missing.replace('{q}', '3'))).toBeTruthy();
    await button(n.fixAnswers);
    await userEvent.type(screen.getByLabelText(n.answers), ' 3b');
    expect(screen.getByText(n.allAnswered.replace('{n}', '4'))).toBeTruthy();

    // Hech kim tanlanmagan — tugma «Kimga»ga olib boradi; Vali ikkala guruhda, bir marta sanaladi
    await press(n.pickWhom);
    await userEvent.click(await screen.findByRole('checkbox', { name: /IELTS B2/u }));
    await button(w.done.replace('{n}', '2'));
    await userEvent.click(screen.getByRole('checkbox', { name: /IELTS B1/u }));
    await press(w.done.replace('{n}', '3'));

    expect(await screen.findByText(n.whom.replace('{names}', 'IELTS B2, IELTS B1'))).toBeTruthy();
    expect((screen.getByLabelText(n.name) as HTMLInputElement).value).toBe('5-mavzu: kasrlar');
    await press(n.sendTo.replace('{n}', '3'));

    expect(await screen.findByText(m.hardest)).toBeTruthy();
    const sent = calls.filter((c) => c.method !== 'GET' && c.path.startsWith('/tests'));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      path: '/tests/online',
      body: {
        title: '5-mavzu: kasrlar',
        date: '2026-11-16',
        questionCount: 4,
        fileId: 'f1',
        key: { text: 'acbd' },
        targets: { groupIds: ['g1', 'g2'], studentIds: [] },
        send: true,
      },
    });
    // Butun yoʻlni bosib oʻtadi: band CI mashinasida standart 5 soniya yetmaydi.
  }, 15_000);

  it('internet uzilib qayta bosilsa — oʻsha ID bilan ketadi (ikkinchi test chiqmaydi)', async () => {
    let tries = 0;
    const { calls, press } = await open(undefined, {
      'POST /tests/online': () =>
        (tries += 1) === 1 ? json(503, { code: 'INTERNAL' }) : json(201, view()),
    });
    await userEvent.type(await screen.findByLabelText(n.name), 'Test');
    await pickFile();
    await userEvent.type(screen.getByLabelText(n.answers), 'abcd');
    await press(n.pickWhom);
    await userEvent.click(await screen.findByRole('checkbox', { name: /IELTS B2/u }));
    await press(w.done.replace('{n}', '2'));
    await press(n.sendTo.replace('{n}', '2'));
    await screen.findByRole('alert');
    await press(n.sendTo.replace('{n}', '2'));
    await screen.findByText(m.hardest);
    const ids = calls
      .filter((c) => c.path === '/tests/online')
      .map((c) => (c.body as { id: string }).id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  it('tanlangan oʻquvchilar: ism boʻyicha; guruhi tanlangani qayta belgilanmaydi', async () => {
    const { press, button } = await open();
    await userEvent.click(await screen.findByText(n.whomEmpty));
    await userEvent.click(await screen.findByRole('checkbox', { name: /IELTS B2/u }));
    await userEvent.click(screen.getByText(w.students));
    const vali = await screen.findByRole('checkbox', { name: /Vali Karimov/u });
    expect(vali.getAttribute('aria-checked')).toBe('true');
    expect((vali as HTMLButtonElement).disabled).toBe(true);
    // Oddiy apostrof bilan ham topiladi
    await userEvent.type(screen.getByRole('searchbox'), "o'g'il");
    await userEvent.click(await screen.findByRole('checkbox', { name: /Sobirova/u }));
    await press(w.done.replace('{n}', '3'));
    expect(await screen.findByText(w.studentsPicked.replace('{n}', '1'))).toBeTruthy();
    await button(w.done.replace('{n}', '3'));
  });

  it('«Hozircha hech kim»: faqat nom bilan saqlanadi, hech kimga ketmaydi', async () => {
    const { calls, press } = await open();
    await userEvent.type(await screen.findByLabelText(n.name), '6-mavzu');
    await userEvent.click(screen.getByText(n.whomEmpty));
    await userEvent.click(await screen.findByRole('checkbox', { name: /Hozircha hech kim/u }));
    await press(w.doneNobody);
    await press(n.save);
    expect(await screen.findByText(t.testsHub.empty)).toBeTruthy();
    const body = calls.find((c) => c.path === '/tests/online')?.body;
    expect(body).toMatchObject({ send: false, targets: { groupIds: [], studentIds: [] } });
    expect(body).not.toHaveProperty('key');
  });

  it('yuborilmagan test shu formada ochiladi va saqlangan fayli bilan yuboriladi', async () => {
    const { calls, press } = await open(
      view({ state: 'draft', settings: { variants: 4, timeLimitMin: 40 } }),
    );
    expect(((await screen.findByLabelText(n.name)) as HTMLInputElement).value).toBe('5-mavzu');
    expect((screen.getByLabelText(n.answers) as HTMLTextAreaElement).value).toBe('1a 2b 3c 4d 5a');
    expect(screen.getByText(n.fileSaved)).toBeTruthy();
    expect(screen.getByText(n.minutes.replace('{n}', '40'))).toBeTruthy();
    await press(n.sendTo.replace('{n}', '3'));
    expect(await screen.findByText(m.hardest)).toBeTruthy();
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({
      path: '/tests/ot1/online',
      body: { fileId: 'f1', key: { text: 'abcda' }, send: true, settings: { timeLimitMin: 40 } },
    });
  });
});

describe('MT-14 yuborilgan test sahifasi', () => {
  const tile = (name: string) => screen.findByRole('button', { name });
  /** Holat tugmasi → tasdiq oynasidagi amal. */
  const confirm = async (label: string, action: string) => {
    await userEvent.click(await tile(label));
    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('button', { name: action }));
  };

  it('nechtasi topshirdi, eng qiyin savollar; «Tugatish» soʻrab yopadi, keyin «Qayta ochish»', async () => {
    const { calls, wa } = await open(view());
    expect(await screen.findByText('2/3')).toBeTruthy();
    expect(screen.getByText(/^IELTS B2, IELTS B1 · 5 savol$/u)).toBeTruthy();
    expect(screen.getByText(m.questionRow.replace('{q}', '3'))).toBeTruthy();
    expect(wa.MainButton.params.is_visible).toBeFalsy();

    await userEvent.click(await tile(m.finishShort));
    // Natijalar ota-onalarga ketadi — bitta tasodifiy bosish bilan yopilmaydi
    expect((await screen.findByRole('dialog')).textContent).toContain('Hali 1 oʻquvchi');
    await userEvent.click(screen.getByRole('button', { name: t.attendance.cancel }));
    expect(calls.some((c) => c.path === '/tests/ot1/close')).toBe(false);
    await confirm(m.finishShort, m.closeTest);
    expect(await tile(m.reopenTest)).toBeTruthy();
    expect(calls.filter((c) => c.path === '/tests/ot1/close')).toHaveLength(1);
    // Chapdagi «Testlar» roʻyxatida ham «Tugagan» bor — ochiq test sahifasidagisi kerak.
    const page = screen.getAllByRole('main').at(-1);
    expect(page && within(page).getByText(m.closed)).toBeTruthy();
  });

  it('«Savollar»: kalit, hamma savol; fayl qoʻyilgan boʻlsa tanlash oynasi ochilmaydi', async () => {
    await open(view());
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    await userEvent.click(await tile(m.fileLabel));
    if (!input) throw new Error('fayl input yoʻq');
    const pick = vi.spyOn(input, 'click');
    expect(screen.getByText(m.allQuestions)).toBeTruthy();
    expect(screen.getAllByText(/^\d-savol$/u).map((x) => x.textContent)).toEqual(
      [1, 2, 3, 4, 5].map((n) => `${n}-savol`),
    );
    expect(pick).not.toHaveBeenCalled();
    expect(
      screen.getByText(m.keyPreview.replace('{done}', '5').replace('{total}', '5')),
    ).toBeTruthy();
  });

  it('kalit toʻliq emas — ogohlantirish kalitga olib boradi', async () => {
    await open(view({ keyCount: 3 }));
    await userEvent.click(await screen.findByText('Kalit toʻliq emas: 3 / 5'));
    expect(await screen.findByLabelText(m.keyLabel)).toBeTruthy();
  });

  it('natijalar yuklanmasa — xato va «Qayta urinish», «hech kim topshirmagan» emas', async () => {
    await open(view(), { 'GET /tests/ot1': () => json(400, { code: 'BAD' }) });
    expect(await screen.findByText(m.resultsFailed)).toBeTruthy();
    expect(screen.queryByText(m.nobodyDone)).toBeNull();
  });

  it('vaqti kelajakka qoʻyilgan test — «Hozir boshlash» (xato vaqtda tiqilib qolmaydi)', async () => {
    const { calls } = await open(view({ state: 'scheduled' }), {
      'POST /tests/ot1/open': () => json(201, view({ state: 'open' })),
    });
    await confirm(m.startNow, m.startNow);
    await waitFor(() => expect(calls.some((c) => c.path === '/tests/ot1/open')).toBe(true));
  });

  it('ochiq testga oʻquvchi qoʻshish — PUT /targets; «Hozircha hech kim» bu yerda yoʻq', async () => {
    const { calls, press } = await open(
      view({ targets: { groups: [{ id: 'g1', name: 'IELTS B2' }], students: [] } }),
    );
    await userEvent.click(
      await screen.findByRole('radio', { name: m.tabs.whom.replace('{n}', '3') }),
    );
    expect(screen.getByText('IELTS B2')).toBeTruthy();
    await userEvent.click(screen.getByText(m.whomAdd));
    await userEvent.click(await screen.findByRole('checkbox', { name: /IELTS B1/u }));
    expect(screen.queryByText(w.nobody)).toBeNull();
    await press(w.done.replace('{n}', '3'));
    await screen.findByText(m.hardest);
    expect(calls.find((c) => c.path === '/tests/ot1/targets')?.body).toEqual({
      groupIds: ['g1', 'g2'],
      studentIds: [],
    });
  });

  it('savollari matn bilan yozilgan yuborilmagan test — formada emas, oʻz sahifasida', async () => {
    const { button } = await open(view({ state: 'draft', hasQuestions: true, fileId: null }));
    await screen.findByText(m.hardest);
    await button(m.openTest);
  });
});

describe('T-274/T-280 kalit matni', () => {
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
