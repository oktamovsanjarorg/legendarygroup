import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import type { StudentHit } from './search.js';
import { studentLine, studentTags } from './student-tags.js';

const c = t.studentTags;
const base: StudentHit = {
  id: 's1',
  code: 'LG-1042',
  name: 'Allayarova Dilnura',
  phone: '+998901234567',
  groups: ['IELTS-A1'],
  debt: 0n,
};

describe('Roʻyxat teglari (kartani ochmasdan)', () => {
  it('qarz yoʻq — yashil; maʼlumot kelmagan teglar chiqmaydi', () => {
    expect(studentTags(base)).toEqual([{ tone: 'success', text: c.paid }]);
    expect(studentLine(base)).toBe('LG-1042 · +998901234567 · IELTS-A1');
    expect(studentLine({ ...base, phone: '', groups: [] })).toBe('LG-1042');
  });

  it('qarz, muzlatish, oy davomati, bot va ota-ona — tartib bilan', () => {
    const tags = studentTags({
      ...base,
      debt: 400_000n,
      frozen: true,
      month: { absent: 3, late: 1 },
      telegram: false,
      guardianTelegram: true,
    });
    expect(tags).toEqual([
      { tone: 'danger', text: formatMoney(-400_000n) },
      { tone: 'info', text: c.frozen },
      { tone: 'danger', text: 'Bu oy 3 ta kelmadi' },
      { tone: 'warning', text: '1 marta kechikdi' },
      { tone: 'warning', text: c.noBot },
      { tone: 'muted', text: c.parent },
    ]);
    const one = studentTags({ ...base, month: { absent: 1, late: 0 }, telegram: true });
    expect(one.map((x) => x.tone)).toEqual(['success', 'warning', 'muted']);
  });
});
