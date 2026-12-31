import { ROLE_PERMISSIONS } from '@lg/contracts';
import { webMessages as t } from '@lg/i18n';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NAV } from '../../layout/nav.js';
import { fakeApi, renderApp } from '../../test/app.js';
import { helpFor } from './index.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('W-36 «Qoʻllanma» (T-123, T-627)', () => {
  it('har rolga koʻpi bilan 8 ta; ruxsati yoʻq ish chiqmaydi', () => {
    for (const role of ['director', 'admin', 'teacher'] as const)
      expect(helpFor(new Set(ROLE_PERMISSIONS[role])).length).toBeLessThanOrEqual(8);
    const admin = helpFor(new Set(ROLE_PERMISSIONS.admin)).map((x) => x.to);
    expect(admin).not.toContain('/payroll');
    expect(admin).not.toContain('/staff');
  });

  it('har ish menyuda bor — tugma ochadigan yoʻl mavjud', () => {
    for (const task of t.help.tasks) expect(NAV.map((i) => i.to)).toContain(task.to);
  });

  it('nomi menyu bilan bir xil, tugma sahifani ochadi', async () => {
    fakeApi(ROLE_PERMISSIONS.director, () => undefined);
    renderApp('/help');
    const first = helpFor(new Set(ROLE_PERMISSIONS.director))[0]!;
    const link = await screen.findByRole('link', { name: `${t.help.open}: ${first.label}` });
    expect(link.getAttribute('href')).toBe(first.to);
  });
});
