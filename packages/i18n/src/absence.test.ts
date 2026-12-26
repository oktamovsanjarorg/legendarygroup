import { describe, expect, it } from 'vitest';
import { absenceDayLabel, formatAbsenceReasons } from './absence.js';

describe('BR-31a kelmaslik sababi matni', () => {
  it('javob yoʻq — «Sababi aytilmagan»', () => {
    expect(formatAbsenceReasons([])).toBe('Sababi aytilmagan');
    expect(formatAbsenceReasons(undefined)).toBe('Sababi aytilmagan');
  });

  it('bitta javob; «Boshqa» — oʻz soʻzi bilan (maxsus belgilar ham)', () => {
    expect(formatAbsenceReasons([{ kind: 'sick', text: null, by: 'mother' }])).toBe(
      'Kasal, onasi aytdi',
    );
    expect(formatAbsenceReasons([{ kind: 'other', text: 'Toʻyda $& edi', by: 'student' }])).toBe(
      'Toʻyda $& edi, oʻzi aytdi',
    );
  });

  it('ikki xil javob — ikkalasi ham; bir xil — birlashadi', () => {
    expect(
      formatAbsenceReasons([
        { kind: 'sick', text: null, by: 'mother' },
        { kind: 'family', text: null, by: 'student' },
      ]),
    ).toBe('Kasal, onasi aytdi · Oilaviy sabab, oʻzi aytdi');
    expect(
      formatAbsenceReasons([
        { kind: 'sick', text: null, by: 'father' },
        { kind: 'sick', text: null, by: 'student' },
      ]),
    ).toBe('Kasal, otasi va oʻzi aytdi');
  });

  it('dars sanasi: bugun, kecha, sana (yil almashganda ham)', () => {
    expect(absenceDayLabel('2027-01-01', '2027-01-01')).toBe('bugun');
    expect(absenceDayLabel('2026-12-31', '2027-01-01')).toBe('kecha');
    expect(absenceDayLabel('2026-12-24', '2026-12-26')).toBe('24-dekabr kuni');
  });
});
