import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { GuardianRows } from './profile-parts.js';
import { GUARDIANS } from './mock.js';

afterEach(cleanup);

const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);

describe('T-265: oʻquvchi profili — ota-onalar', () => {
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
});
