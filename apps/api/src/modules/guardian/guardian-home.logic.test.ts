import { describe, expect, it } from 'vitest';
import { groupAverage } from '../tests/child-tests.service.js';
import { type AttentionInput, buildAttention } from './guardian-home.logic.js';

const now = new Date('2026-12-17T10:00:00Z');
const base: AttentionInput = { now, debt: null, invoices: [], today: [], last: null, chat: [] };
const test = { testId: 't1', title: 'Mock', date: '2026-12-16', percent: 80, groupAverage: 70 };
const msg = (direction: 'in' | 'out', createdAt: string) =>
  ({ kind: 'message', direction, createdAt, text: 'Salom' }) as const;

describe('T-260 Diqqat kartasi (buildAttention)', () => {
  it('hech narsa boʻlmasa — boʻsh (karta chiqmaydi)', () => {
    expect(buildAttention(base)).toEqual([]);
  });

  it('BR-20 qarz — eng yaqin toʻlanmagan hisob muddati bilan; avans/nol — band yoʻq', () => {
    const invoices = [
      { dueDate: '2026-12-20', status: 'open' },
      { dueDate: '2026-12-05', status: 'partially_paid' },
      { dueDate: '2026-11-05', status: 'paid' },
    ] as const;
    expect(buildAttention({ ...base, debt: 150_000n, invoices })).toEqual([
      { kind: 'debt', amount: '150000', dueDate: '2026-12-05' },
    ]);
    expect(buildAttention({ ...base, debt: -1n, invoices })).toEqual([]);
    expect(buildAttention({ ...base, debt: 0n })).toEqual([]);
  });

  it('bugun kelmadi; kechikdi/keldi — band yoʻq', () => {
    const today = [
      { status: 'late', groupName: 'A' },
      { status: 'absent', groupName: 'B' },
    ];
    expect(buildAttention({ ...base, today })).toEqual([{ kind: 'absent_today', groupName: 'B' }]);
    expect(buildAttention({ ...base, today: [{ status: 'present', groupName: 'A' }] })).toEqual([]);
  });

  it('yangi natija — 3 kun ichida; eskisi chiqmaydi', () => {
    const fresh = { test, submittedAt: new Date('2026-12-15T10:00:00Z') };
    expect(buildAttention({ ...base, last: fresh })).toEqual([
      { kind: 'new_result', testId: 't1', title: 'Mock', percent: 80 },
    ]);
    const old = { test, submittedAt: new Date('2026-12-13T09:00:00Z') };
    expect(buildAttention({ ...base, last: old })).toEqual([]);
  });

  it('markaz javobi — oxirgi xabar markazdan va yangi boʻlsa; ota-ona yana yozgan boʻlsa — yoʻq', () => {
    const reply = [msg('in', '2026-12-16T08:00:00Z'), msg('out', '2026-12-16T09:00:00Z')];
    expect(buildAttention({ ...base, chat: reply })).toEqual([
      { kind: 'center_reply', at: '2026-12-16T09:00:00Z', text: 'Salom' },
    ]);
    expect(
      buildAttention({ ...base, chat: [...reply, msg('in', '2026-12-16T10:00:00Z')] }),
    ).toEqual([]);
    expect(buildAttention({ ...base, chat: [msg('out', '2026-12-01T09:00:00Z')] })).toEqual([]);
    // Bot xabari (natija, davomat) — markaz javobi emas
    const bot = { kind: 'bot', direction: 'out', createdAt: '2026-12-17T09:00:00Z', text: 'x' };
    expect(buildAttention({ ...base, chat: [bot] as AttentionInput['chat'] })).toEqual([]);
  });

  it('tartib: qarz → kelmadi → natija → javob', () => {
    const all = buildAttention({
      ...base,
      debt: 1n,
      today: [{ status: 'absent', groupName: 'B' }],
      last: { test, submittedAt: now },
      chat: [msg('out', '2026-12-17T09:00:00Z')],
    });
    expect(all.map((a) => a.kind)).toEqual(['debt', 'absent_today', 'new_result', 'center_reply']);
  });
});

describe('T-260 guruh oʻrtachasi', () => {
  it('ikkitadan kam natija — null; aks holda yaxlitlangan oʻrtacha', () => {
    expect(groupAverage([{ percent: 80 }])).toBeNull();
    expect(groupAverage([{ percent: 80 }, { percent: 65 }, null])).toBe(73);
  });
});
