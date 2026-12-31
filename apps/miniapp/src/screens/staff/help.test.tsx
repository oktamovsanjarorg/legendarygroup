import { ROLE_PERMISSIONS } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HELP_LIMIT, HELP_ORDER, helpFor } from '../../data/staff-help.js';
import { STAFF_MENU } from '../../data/staff-menu.js';
import { createAppRouter } from '../../router.js';
import { HelpView } from './help.js';

afterEach(cleanup);
const keys = (role: 'admin' | 'director') => helpFor(ROLE_PERMISSIONS[role]).map((x) => x.key);

describe('MS-34 Qoʻllanma (T-163, T-627)', () => {
  it('har rolga koʻpi bilan 8 ta; ruxsati yoʻq ish chiqmaydi', () => {
    for (const role of ['admin', 'director'] as const) expect(keys(role)).toHaveLength(HELP_LIMIT);
    for (const key of ['finance', 'payroll', 'people']) expect(keys('admin')).not.toContain(key);
    expect(helpFor(['lead.manage']).map((x) => x.key)).toEqual(['leads']);
    expect(helpFor([])).toEqual([]);
  });

  it('har ish — menyudagi band, tugma ochadigan yoʻl bor', () => {
    const routes = Object.keys(createAppRouter().routesByPath).map((x) => x.replace(/\/$/, ''));
    for (const key of HELP_ORDER) {
      const item = STAFF_MENU.find((i) => i.key === key);
      expect(routes, key).toContain(item?.to);
    }
  });

  it('nomi menyu bilan bir xil; bosilsa oʻsha sahifa ochiladi', () => {
    const onOpen = vi.fn();
    render(<HelpView permissions={ROLE_PERMISSIONS.admin} onOpen={onOpen} />);
    fireEvent.click(screen.getByText(t.staffMore.items.pay));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ to: '/staff/pay' }));
    expect(screen.getByText(t.staffHelp.tasks.pay)).toBeDefined();
  });
});
