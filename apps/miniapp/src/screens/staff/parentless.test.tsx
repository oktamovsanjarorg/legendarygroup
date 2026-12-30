import type { GuardianCoverage } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { liveList, visitOf } from '../../data/parent-connect.js';
import { ParentlessView } from './parentless.js';

afterEach(cleanup);
const p = t.parentless;
const data: GuardianCoverage = {
  total: 12,
  withoutParent: 5,
  onBot: { count: 2, ready: 2, lastSentAt: null },
  offBot: 3,
  groups: [{ groupId: 'g1', name: 'IELTS B1', offBot: 3 }],
};
const wrap = (d: GuardianCoverage) => {
  const on = { onRemind: vi.fn(), onGroup: vi.fn() };
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <ParentlessView data={d} busy={false} note={null} {...on} />
    </TelegramProvider>,
  );
  return on;
};

describe('F-01 «Ota-onasi botda yoʻq» (Q-9 a)', () => {
  it('yuborish faqat tasdiqdan keyin; guruh bosilsa — QR oynasi', () => {
    const on = wrap(data);
    fireEvent.click(screen.getByRole('button', { name: p.remind.replace('{n}', '2') }));
    expect(on.onRemind).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: p.remindAction }));
    expect(on.onRemind).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: /IELTS B1/ }));
    expect(on.onGroup).toHaveBeenCalledWith('g1');
  });

  it('hammasiga yaqinda yuborilgan boʻlsa — tugma yopiq, sana koʻrinadi', () => {
    wrap({ ...data, onBot: { count: 2, ready: 0, lastSentAt: '2026-12-29T10:00:00.000Z' } });
    expect(screen.getByRole('button', { name: p.allSent })).toHaveProperty('disabled', true);
    expect(screen.getByText(/Oxirgi yuborilgan/)).toBeTruthy();
  });

  it('hamma ulangan boʻlsa — boʻsh holat', () => {
    wrap({ ...data, withoutParent: 0, offBot: 0, groups: [], onBot: { ...data.onBot, count: 0 } });
    expect(screen.getByText(p.empty)).toBeTruthy();
  });

  it('QR oynasi: oldin botda boʻlgan sanalmaydi; yangi kirgan tepada, holati oʻzgaradi', () => {
    const kid = (studentId: string, onBot = false, parentOnBot = false) => ({
      studentId,
      fullName: studentId,
      onBot,
      parentOnBot,
    });
    const visit = visitOf('live-1', [kid('a', true), kid('b'), kid('c')]);
    const one = liveList(visit, [kid('a', true), kid('b', true), kid('c')], 1000);
    expect([one.total, one.joined.map((x) => x.state)]).toEqual([2, ['justNow']]);
    const two = liveList(visit, [kid('a', true), kid('b', true), kid('c', true, true)], 20_000);
    expect(two.joined.map((x) => [x.studentId, x.state])).toEqual([
      ['c', 'done'],
      ['b', 'waiting'],
    ]);
  });
});
