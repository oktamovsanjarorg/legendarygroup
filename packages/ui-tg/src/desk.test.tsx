import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canGoFullscreen, useTyping } from './desk.js';
import { createFakeWebApp } from './testing.js';

afterEach(cleanup);

function Probe() {
  return (
    <div>
      <input aria-label="matn" />
      <input type="checkbox" aria-label="belgi" />
      <span>{useTyping() ? 'yozyapti' : 'yoq'}</span>
    </div>
  );
}

const wait = (ms: number) => act(() => new Promise((ok) => setTimeout(ok, ms)));

describe('desk (T-175)', () => {
  it('brauzerdagi Telegram ham kompyuter mijozi; telefon — yoʻq', () => {
    expect(canGoFullscreen(createFakeWebApp({ platform: 'webk', version: '8.0' }))).toBe(true);
    expect(canGoFullscreen(createFakeWebApp({ platform: 'android', version: '8.0' }))).toBe(false);
    expect(canGoFullscreen(createFakeWebApp({ platform: 'tdesktop', version: '7.0' }))).toBe(false);
  });

  it('matn maydonida fokus — yozyapti; belgi katakchasi va fokus chiqishi — yoʻq', async () => {
    const r = render(<Probe />);
    act(() => r.getByLabelText('matn').focus());
    expect(r.getByText('yozyapti')).toBeTruthy();
    act(() => r.getByLabelText('belgi').focus());
    await wait(200);
    expect(r.getByText('yoq')).toBeTruthy();
  });

  it('T-545: bosish tugamaguncha «yozyapti» turadi — menyu barmoq ostida chiqib qolmaydi', async () => {
    const r = render(<Probe />);
    act(() => r.getByLabelText('matn').focus());
    fireEvent.pointerDown(r.getByLabelText('belgi'));
    act(() => r.getByLabelText('belgi').focus());
    await wait(250);
    expect(r.getByText('yozyapti')).toBeTruthy();
    fireEvent.pointerUp(r.getByLabelText('belgi'));
    await wait(200);
    expect(r.getByText('yoq')).toBeTruthy();
  });
});
