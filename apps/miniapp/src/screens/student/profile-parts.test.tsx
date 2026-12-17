import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuardianRows, NotificationPrefsSection } from './profile-parts.js';
import { GUARDIANS, PREFS } from './mock.js';

afterEach(cleanup);

const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);

describe('T-265: oʻquvchi profili — ota-onalar va bildirishnomalar', () => {
  it('ulangan ota-onalar: ism, kimi va botga ulanganmi', () => {
    wrap(
      <ul>
        <GuardianRows guardians={GUARDIANS} />
      </ul>,
    );
    expect(screen.getByText('Dilnoza Aliyeva')).toBeDefined();
    expect(screen.getByText('Onasi')).toBeDefined();
    expect(screen.getByText('Botga ulangan')).toBeDefined();
    expect(screen.getByText('Ulanmagan')).toBeDefined();
  });

  it('ota-ona yoʻq — boʻsh holat matni', () => {
    wrap(
      <ul>
        <GuardianRows guardians={[]} />
      </ul>,
    );
    expect(screen.getByText('Hali ota-ona ulanmagan')).toBeDefined();
  });

  it('ixtiyoriy tur oʻchiriladi; majburiysi bosilmaydi', () => {
    const onToggle = vi.fn();
    wrap(<NotificationPrefsSection prefs={PREFS} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole('switch', { name: /Onlayn test eslatmasi/ }));
    expect(onToggle).toHaveBeenCalledWith('online_test_reminder', false);
    const mandatory = screen.getByRole('switch', { name: /Markaz javobi/ });
    expect(mandatory.hasAttribute('disabled')).toBe(true);
    expect(mandatory.getAttribute('aria-checked')).toBe('true');
  });
});
