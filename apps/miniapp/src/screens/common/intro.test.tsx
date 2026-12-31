import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cloudIntroStore } from '../../session/intro-store.js';
import { introKindOf, IntroView } from './intro.js';

afterEach(cleanup);

describe('C-06 tanishtiruv (T-125)', () => {
  it('rol → toʻplam: ustoz, ota-ona, xodim; oʻquvchi — yoʻq', () => {
    expect(introKindOf('teacher')).toBe('teacher');
    expect(introKindOf('guardian')).toBe('guardian');
    expect(introKindOf('director')).toBe('staff');
    expect(introKindOf('admin')).toBe('staff');
    expect(introKindOf('student')).toBeNull();
  });

  it('bitta ekran; MainButton «Boshlash» ilovani ochadi', () => {
    const wa = createFakeWebApp();
    const onDone = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <IntroView kind="guardian" onDone={onDone} />
      </TelegramProvider>,
    );
    expect(screen.getByRole('heading', { name: t.intro.guardian.title })).toBeTruthy();
    expect(wa.MainButton.params.text).toBe(t.intro.start);
    act(() => wa.MainButton.click());
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('koʻrilgani CloudStorage’da, rol toʻplami boʻyicha alohida', async () => {
    const wa = createFakeWebApp();
    const s = cloudIntroStore(wa);
    expect(await s.seen('teacher')).toBe(false);
    await s.markSeen('teacher');
    expect(await s.seen('teacher')).toBe(true);
    expect(await s.seen('staff')).toBe(false);
  });
});
