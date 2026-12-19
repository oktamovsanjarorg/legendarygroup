import { describe, expect, it } from 'vitest';
import {
  defaultSections,
  keyFromRequest,
  maxScoreOf,
  sectionErrors,
  stateOf,
} from './online-tests.logic.js';

describe('T-272 onlayn test mantiqi', () => {
  it('eng koʻp ball: boʻlimlar yigʻindisi, yuqoriga yaxlitlanadi (DTM 3,1 ball)', () => {
    expect(maxScoreOf(defaultSections(30))).toBe(30);
    expect(
      maxScoreOf([
        { id: 'a', from: 1, to: 10, pointsMilli: '3100' },
        { id: 'b', from: 11, to: 30, pointsMilli: '1100' },
      ]),
    ).toBe(53);
    expect(maxScoreOf([{ id: 'a', from: 1, to: 1, pointsMilli: '500' }])).toBe(1);
  });

  it('boʻlimlar savollarni toʻliq qamrashi kerak', () => {
    expect(sectionErrors(defaultSections(5), 5)).toEqual([]);
    expect(sectionErrors(defaultSections(5), 6)).toEqual(['6–6 savollar hech bir boʻlimda yoʻq.']);
  });

  it('holat: ochilmagan, rejalashtirilgan, ochiq, yopilgan', () => {
    const now = new Date('2026-12-13T10:00:00Z');
    expect(stateOf({}, now)).toBe('draft');
    expect(stateOf({ opensAt: '2026-12-13T11:00:00Z' }, now)).toBe('scheduled');
    expect(stateOf({ opensAt: '2026-12-13T09:00:00Z' }, now)).toBe('open');
    expect(
      stateOf({ opensAt: '2026-12-13T09:00:00Z', closesAt: '2026-12-13T10:00:00Z' }, now),
    ).toBe('closed');
  });

  it('kalit: matn domen parseri bilan; aniq javoblarda variant chegarasi tekshiriladi', () => {
    expect(keyFromRequest({ text: 'abca' }, 4, 4)).toEqual({
      answers: ['a', 'b', 'c', 'a'].map((v) => ({ t: 'choice', v })),
    });
    expect(keyFromRequest({ text: 'abce' }, 4, 4)).toHaveProperty('errors');
    expect(
      keyFromRequest(
        { answers: [{ t: 'choice', v: 'e' }, { t: 'numeric', v: '2.5' }, null] },
        3,
        4,
      ),
    ).toEqual({ errors: ['1-savol: «e» variant yoʻq (a–d).'] });
    expect(keyFromRequest({ answers: [{ t: 'void' }] }, 2, 4)).toEqual({
      errors: ['Kalitda 1 ta javob, testda 2 ta savol.'],
    });
  });
});

describe('T-280 yozma savollar kaliti', () => {
  it('oxirgi N savol yozma: variantli qism + yozma qatorlar', () => {
    expect(keyFromRequest({ text: 'abc', written: '4: 12,5\n5: Navoiy | Navoi' }, 5, 4, 2)).toEqual(
      {
        answers: [
          { t: 'choice', v: 'a' },
          { t: 'choice', v: 'b' },
          { t: 'choice', v: 'c' },
          { t: 'numeric', v: '12,5' },
          { t: 'text', any: ['Navoiy', 'Navoi'], norm: 'uz+cyr' },
        ],
      },
    );
  });

  it('yozma kaliti yetishmasa yoki variant qismi qisqa — aniq xato', () => {
    expect(keyFromRequest({ text: 'abc', written: '4: 1' }, 5, 4, 2)).toEqual({
      errors: ['Yozma savollar kaliti yoʻq: 5-savol.'],
    });
    expect(keyFromRequest({ text: 'a', written: '3: 1' }, 3, 4, 1)).toHaveProperty('errors');
  });
});
