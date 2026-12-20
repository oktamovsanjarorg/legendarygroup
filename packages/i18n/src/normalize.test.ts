import { describe, expect, it } from 'vitest';
import { compareUz, sortKeyUz, tidyLabel } from './normalize.js';

describe('T-524 nom koʻrinishi va tartib', () => {
  it('tidyLabel: qavs va boʻshliqlar bir xil', () => {
    expect(tidyLabel('Kimyo (1-guruh )')).toBe('Kimyo (1-guruh)');
    expect(tidyLabel('Kimyo(2-guruh)')).toBe('Kimyo (2-guruh)');
    expect(tidyLabel('  Ingliz   tili ')).toBe('Ingliz tili');
    expect(tidyLabel('(A)')).toBe('(A)');
  });

  it('compareUz: apostrof shakllari va harf kattaligi tartibni buzmaydi; raqam — son', () => {
    const names = [
      'Oʻrinboyeva Malika',
      'aliyev Vali',
      'Orifov Bek',
      'O’rinov Sardor',
      "O'rinboyev Jasur",
      'Gʻaniyeva Shahzoda',
      'Gafurov Ali',
      'Abdumoʼminov Husan',
      'Abdumirzayev Aziz',
    ];
    expect([...names].sort(compareUz)).toEqual([
      'Abdumirzayev Aziz',
      'Abdumoʼminov Husan',
      'aliyev Vali',
      'Gafurov Ali',
      'Gʻaniyeva Shahzoda',
      'Orifov Bek',
      "O'rinboyev Jasur",
      'Oʻrinboyeva Malika',
      'O’rinov Sardor',
    ]);
    expect(['Kimyo (10-guruh)', 'Kimyo (2-guruh)', 'Kimyo (1-guruh)'].sort(compareUz)).toEqual([
      'Kimyo (1-guruh)',
      'Kimyo (2-guruh)',
      'Kimyo (10-guruh)',
    ]);
    expect(sortKeyUz('Oʻ G‘')).toBe('o g');
  });
});
