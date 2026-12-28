import {
  CreateOnlineTestRequest,
  ONLINE_TEST_LIMITS,
  type OnlineTestView,
  SaveOnlineTestRequest,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import { rangesText, readAnswers, readWritten } from './answer-text.js';
import {
  checkAnswers,
  EMPTY_TEST,
  extraSummary,
  formOf,
  type NewTestForm,
  nextStep,
  toSaveRequest,
} from './new-test-form.js';
import { NO_CHOICE, type Whom } from './test-whom.js';

const n = t.newTest;
const G = '11111111-1111-4111-8111-111111111111';
const F = '22222222-2222-4222-8222-222222222222';
const NOW = Date.parse('2026-12-26T10:00:00+05:00');
const whom: Whom = { kind: 'some', groupIds: [G], studentIds: [] };
const form = (over: Partial<NewTestForm> = {}): NewTestForm => ({
  ...EMPTY_TEST,
  title: 'Kasrlar',
  answers: 'abcd',
  ...over,
});
const request = (f: NewTestForm, w: Whom = whom, send = true) =>
  toSaveRequest({ form: f, fileId: F, whom: w, today: '2026-12-26', send });
const step = (f: NewTestForm, over: Partial<Parameters<typeof nextStep>[0]> = {}) =>
  nextStep({ form: f, file: 'ready', whom, audience: 16, nowMs: NOW, ...over });

describe('javoblar matni', () => {
  it.each([
    ['1a 2c 3b', 'acb'],
    ['1-a, 2-c, 3-b', 'acb'],
    ['1 – A; 2 – C; 3 – B.', 'acb'],
    ['1) a 2) c 3) b', 'acb'],
    ['1. A\n2. C\n3. B', 'acb'],
    ['3b 1a 2c', 'acb'],
    ['acb', 'acb'],
    ['a, c, b', 'acb'],
    ['А В Б', 'acb'],
    ['132', 'acb'],
  ])('%s', (text, expected) => {
    const sheet = readAnswers(text);
    expect(sheet.cells.join('')).toBe(expected);
    expect(sheet).toMatchObject({ count: 3, missing: [], bad: [] });
  });

  it('javobsiz va tushunarsiz savollar raqami bilan aytiladi', () => {
    expect(readAnswers('1a 2- 5d').missing).toEqual([2, 3, 4]);
    expect(readAnswers('1a 2x 3c')).toMatchObject({ bad: ['2: x'], missing: [] });
    expect(readAnswers('')).toMatchObject({ count: 0, missing: [] });
    expect(rangesText([2, 4, 5, 7, 8, 9])).toBe('2, 4, 5, 7–9');
  });

  it('yozma savollar variantlilardan keyin; raqamsiz qator — navbatdagisi', () => {
    expect(readWritten('31: 12,5\nNavoiy | Navoi', 30)).toEqual({ count: 2, missing: [] });
    expect(readWritten('33: 7', 30)).toEqual({ count: 3, missing: [31, 32] });
    expect(readWritten('', 30)).toEqual({ count: 0, missing: [] });
  });
});

describe('T-535 savollar soni: forma va server chegarasi bitta (ilgari 300 va 200)', () => {
  const answers = (count: number) => 'abcd'.repeat(100).slice(0, count);

  it('200 ta — ketadi, 201 ta — formaning oʻzida toʻxtaydi', () => {
    expect(ONLINE_TEST_LIMITS.maxQuestions).toBe(200);
    const ok = form({ answers: answers(200) });
    expect(step(ok)).toEqual({ kind: 'send', count: 16 });
    expect(SaveOnlineTestRequest.safeParse(request(ok)).success).toBe(true);

    const over = form({ answers: answers(201) });
    expect(checkAnswers(over)).toMatchObject({
      state: 'bad',
      text: n.tooMany.replace('{n}', '200'),
    });
    expect(step(over)).toEqual({ kind: 'blocked', text: n.fixAnswers });
  });

  it('yozma savollar ham shu chegaraga kiradi', () => {
    const over = form({ answers: answers(199), written: '200: 5\n201: 6' });
    expect(checkAnswers(over).text).toBe(n.tooMany.replace('{n}', '200'));
  });
});

describe('asosiy tugma', () => {
  it('nima yetishmasa — oʻshani aytadi', () => {
    const text = (f: NewTestForm, over = {}) => {
      const s = step(f, over);
      return s.kind === 'blocked' ? s.text : s.kind;
    };
    expect(text(form({ title: ' ' }))).toBe(n.needName);
    expect(text(form(), { file: 'none' })).toBe(n.needFile);
    expect(text(form(), { file: 'uploading' })).toBe(n.waitFile);
    expect(text(form({ answers: '' }))).toBe(n.needAnswers);
    expect(text(form({ answers: '1a 3c' }))).toBe(n.fixAnswers);
    expect(text(form({ timeLimit: '700' }))).toBe(n.needTime);
    expect(text(form({ closesAt: '2026-12-26T09:00' }))).toBe(n.badDates);
    expect(text(form({ opensAt: '2026-12-27T09:00', closesAt: '2026-12-27T08:00' }))).toBe(
      n.badDates,
    );
    expect(text(form(), { whom: NO_CHOICE })).toBe('whom');
    expect(text(form(), { audience: 0 })).toBe(n.emptyAudience);
    expect(text(form())).toBe('send');
  });

  it('«Hozircha hech kim» — fayl va javobsiz ham saqlanadi, xato javob bilan esa yoʻq', () => {
    const nobody = { whom: { kind: 'nobody' } as const, file: 'none' as const };
    expect(step(form({ answers: '' }), nobody)).toEqual({ kind: 'save' });
    expect(step(form({ answers: '1a 3c' }), nobody).kind).toBe('blocked');
  });
});

describe('forma → soʻrov → forma', () => {
  it('server sxemasidan oʻtadi; «Qoʻshimcha» sozlamalari joyida', () => {
    const f = form({
      answers: 'abcde',
      written: '6: 12,5',
      opensAt: '2026-12-27T09:00',
      closesAt: '2026-12-27T20:00',
      timeLimit: '40',
      scoring: 'school',
      reveal: 'never',
    });
    const body = request(f);
    expect(CreateOnlineTestRequest.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({
      date: '2026-12-27',
      questionCount: 6,
      scale: 'five_point',
      key: { text: 'abcde', written: '6: 12,5' },
      // «e» yozilgan — variantlar oʻzi 5 taga koʻtariladi
      settings: { variants: 5, writtenCount: 1, timeLimitMin: 40, reveal: 'never' },
    });
    const { opensAt, closesAt, ...rest } = body.settings ?? { variants: 4, reveal: 'never' };
    const test = {
      ...body,
      settings: { ...rest, closesAt, plannedAt: opensAt },
    } as unknown as OnlineTestView;
    const back = formOf(test, {
      testId: 't',
      keyVersion: 1,
      answers: [
        ...[...'abcde'].map((v) => ({ t: 'choice' as const, v })),
        { t: 'numeric', v: '12,5' },
      ],
    });
    expect(back).toEqual({ ...f, answers: '1a 2b 3c 4d 5e', variants: '5' });
  });

  it('DTM: 90 savolda bloklar 3.1 / 2.1 / 1.1', () => {
    const body = request(form({ answers: 'abc'.repeat(30), scoring: 'dtm' }));
    expect(body.scale).toBe('dtm189');
    expect(body.sections?.map((s) => [s.from, s.to, s.pointsMilli])).toEqual([
      [1, 30, '3100'],
      [31, 60, '2100'],
      [61, 90, '1100'],
    ]);
  });

  it('«Qoʻshimcha» qatori', () => {
    expect(extraSummary(form(), NOW)).toBe(n.moreEmpty);
    expect(
      extraSummary(form({ closesAt: '2026-12-26T20:00', timeLimit: '40', scoring: 'school' }), NOW),
    ).toBe('bugun 20:00 gacha · 40 daqiqa · 5 ballik');
  });
});

describe('BR-44 javoblar satri: xato terish', () => {
  it('savol raqami ikki marta yozilsa — aytiladi', () => {
    expect(readAnswers('1a 1b 2c').twice).toEqual([1]);
    expect(readAnswers('1a 2b 3c').twice).toEqual([]);
  });

  it('rus klaviaturasidagi «С» lotin «c» deb oʻqiladi', () => {
    expect(readAnswers('1А 2В 3С').cells).toEqual(['a', 'c', 'c']);
    expect(readAnswers('1А 2В 3С').bad).toEqual([]);
  });
});
