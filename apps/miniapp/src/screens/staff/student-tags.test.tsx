import { formatMoney, formatPhone, miniappMessages as t } from '@lg/i18n';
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
    expect(studentTags(base).map(({ tone, text }) => ({ tone, text }))).toEqual([
      { tone: 'success', text: c.paid },
    ]);
    expect(studentLine(base)).toBe(`LG-1042 · ${formatPhone('+998901234567')} · IELTS-A1`);
    expect(formatPhone('+998901234567')).toMatch(/^\+998.90.123.45.67$/);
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
    expect(tags.map(({ tone, text }) => ({ tone, text }))).toEqual([
      { tone: 'danger', text: `Qarz ${formatMoney(400_000n)}` },
      { tone: 'info', text: c.frozen },
      { tone: 'danger', text: 'Bu oy 3 ta kelmadi' },
      { tone: 'warning', text: '1 marta kechikdi' },
      { tone: 'warning', text: c.noBot },
      { tone: 'muted', text: c.parent },
    ]);
    const one = studentTags({ ...base, month: { absent: 1, late: 0 }, telegram: true });
    expect(one.map((x) => x.tone)).toEqual(['success', 'warning', 'muted']);
  });

  it('emoji yoʻq: bot va ota-ona belgilarida ikonka bor', () => {
    const tags = studentTags({ ...base, telegram: false, guardianTelegram: false });
    expect(tags.every((x) => !/\p{Extended_Pictographic}/u.test(x.text))).toBe(true);
    expect(tags.slice(1).every((x) => x.icon !== undefined)).toBe(true);
  });

  it('T-248: har tegda ikonka — rang yagona belgi emas (qarz, kelmadi, kech ham)', () => {
    const tags = studentTags({
      ...base,
      debt: 1n,
      frozen: true,
      month: { absent: 2, late: 2 },
      telegram: true,
      guardianTelegram: false,
    });
    expect(tags).toHaveLength(6);
    expect(tags.every((x) => x.icon !== undefined)).toBe(true);
  });
});
