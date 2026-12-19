import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ParentlessView } from './parentless.js';

afterEach(cleanup);
const p = t.parentless;
const wrap = (data: Parameters<typeof ParentlessView>[0]['data']) => {
  const on = { onSheet: vi.fn(), onList: vi.fn() };
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <ParentlessView data={data} busyGroupId={null} note={null} {...on} />
    </TelegramProvider>,
  );
  return on;
};

describe('F-01 Ota-onasiz oʻquvchilar (Q-9 a)', () => {
  it('umumiy son, guruh qatori; bosilsa — shu guruh QR varaqi', () => {
    const on = wrap({
      total: 12,
      withoutParent: 5,
      groups: [{ groupId: 'g1', name: 'IELTS B1', total: 8, withoutParent: 5 }],
    });
    expect(screen.getByText(p.summary.replace('{n}', '5').replace('{total}', '12'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /IELTS B1/ }));
    expect(on.onSheet).toHaveBeenCalledWith('g1');
  });

  it('hamma ulangan boʻlsa — boʻsh holat', () => {
    wrap({ total: 3, withoutParent: 0, groups: [] });
    expect(screen.getByText(p.empty)).toBeTruthy();
  });
});
