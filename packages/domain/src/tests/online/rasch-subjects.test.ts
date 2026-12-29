import { describe, expect, it } from 'vitest';
import { matchSubject, RASCH_SUBJECTS, subjectOfGroups } from './rasch-subjects.js';

describe('T-541 BR-53 fan', () => {
  it.each([
    ['Kimyo', 'kimyo'],
    ['Kimyo(2-guruh)', 'kimyo'],
    ['Kimyo (1-guruh )', 'kimyo'],
    ['MATEMATIKA 9-sinf', 'matematika'],
    ['Oʻzbek tili', 'ona_tili'],
    ["O'zbek tili va adabiyot", 'ona_tili'],
    ['Jahon tarixi', 'tarix'],
    ['Химия', 'kimyo'],
    ['Ingiliz tili', 'off'],
    ['IELTS 7.0', 'off'],
    ['Huquqshunoslik', 'off'],
  ])('%s → %s', (text, id) => expect(matchSubject(text)).toBe(id));

  it.each([
    ['1-guruh'],
    ['nothing'],
    [''],
    [null],
    ['Kimyo va biologiya'],
    ['Mathew'],
    ['Tarixiy'],
  ])('nomaʼlum yoki noaniq: %s → null', (text) => expect(matchSubject(text)).toBeNull());

  it('test fani: yozilgan «Fan» ustun, boʻsh boʻlsa guruh yoki kurs nomi; fanlar har xil — null', () => {
    const g = (name: string, subject: string | null = null, course = 'Kurs') => ({
      name,
      subject,
      course,
    });
    expect(subjectOfGroups([g('Kimyo(2-guruh)'), g('9-B', 'Kimyo')])).toBe('kimyo');
    expect(subjectOfGroups([g('9-B', null, 'Fizika')])).toBe('fizika');
    expect(subjectOfGroups([g('Kimyo 1', 'Robototexnika')])).toBeNull();
    expect(subjectOfGroups([g('Kimyo 1'), g('Fizika 1')])).toBeNull();
    expect(subjectOfGroups([g('Kimyo 1'), g('1-guruh')])).toBeNull();
    expect(subjectOfGroups([g('Ingiliz tili')])).toBe('off');
    expect(subjectOfGroups([])).toBeNull();
  });

  it('kataklar: a va b alohida; yozma qism kimyo, biologiya va ona tilida', () => {
    expect(RASCH_SUBJECTS.matematika.cells).toBe(32 + 3 + 10 * 2);
    expect(RASCH_SUBJECTS.ona_tili.cells).toBe(32 + 3 + 4 + 5 * 2);
    expect(RASCH_SUBJECTS.kimyo.cells).toBe(32 + 3 + 5);
    const written = Object.entries(RASCH_SUBJECTS).flatMap(([id, s]) => (s.written ? [id] : []));
    expect(written.sort()).toEqual(['biologiya', 'kimyo', 'ona_tili']);
  });
});
