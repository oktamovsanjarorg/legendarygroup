import { describe, expect, it } from 'vitest';
import { groupOptions, subjectOptions } from './student-filter-options.js';

const g = (id: string, name: string, subject: string | null, course = 'c1') => ({
  id,
  name,
  subject,
  course: { id: course },
});
// Prod'dagidek: bitta kurs «1-guruh», nomlar har xil yozilgan.
const groups = [
  g('g10', 'Kimyo (10-guruh)', 'Kimyo'),
  g('g2', 'Kimyo(2-guruh)', 'kimyo '),
  g('g1', 'Kimyo (1-guruh )', 'Kimyo'),
  g('ie', 'Ingiliz tili', null),
  g('o1', 'Oʻzbek tili', 'O‘zbek tili'),
];

describe('T-524 oʻquvchilar filtri: fan va guruh variantlari', () => {
  it('fan — takrorsiz, toza, A–Z; yorliqsiz guruh fan bermaydi', () => {
    expect(subjectOptions(groups)).toEqual(['Kimyo', 'O‘zbek tili']);
    expect(subjectOptions([g('x', '1-guruh', null)])).toEqual([]);
  });

  it('guruh — toza nom, fan → raqam (1, 2, 10); fan tanlansa — faqat shu fandagilar', () => {
    const all = { subject: null, courseId: null };
    expect(groupOptions(groups, all).map((x) => x.name)).toEqual([
      'Ingiliz tili',
      'Kimyo (1-guruh)',
      'Kimyo (2-guruh)',
      'Kimyo (10-guruh)',
      'Oʻzbek tili',
    ]);
    expect(groupOptions(groups, { subject: 'Kimyo', courseId: null }).map((x) => x.id)).toEqual([
      'g1',
      'g2',
      'g10',
    ]);
  });
});
