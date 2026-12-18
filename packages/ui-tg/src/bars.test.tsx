import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Bars, Meter, sharePercent } from './bars.js';

afterEach(cleanup);

describe('sharePercent', () => {
  it('soʻm (bigint) float’ga oʻtmasdan: 0–100 oraligʻida, monoton', () => {
    const samples = [0n, 1n, 999n, 650_000n, 48_750_000n, 10n ** 13n];
    for (const m of samples.slice(1))
      for (const v of samples) {
        const p = sharePercent(v, m);
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(100);
        expect(sharePercent(v + 1n, m)).toBeGreaterThanOrEqual(p);
      }
  });

  it('chegaralar: nol, manfiy, max nol, maxdan katta', () => {
    expect(sharePercent(0, 10)).toBe(0);
    expect(sharePercent(-5, 10)).toBe(0);
    expect(sharePercent(5, 0)).toBe(0);
    expect(sharePercent(15n, 10n)).toBe(100);
    expect(sharePercent(48_750_000n, 97_500_000n)).toBe(50);
  });
});

describe('Bars', () => {
  it('eng katta ustun — 100%, qolganlari nisbatda; xulosa soʻz bilan', () => {
    const { container } = render(
      <Bars
        label="Dekabr tushumi eng yuqori"
        items={[
          { label: 'Okt', value: 20_000_000n },
          { label: 'Noy', value: 30_000_000n, caption: '30' },
          { label: 'Dek', value: 40_000_000n, tone: 'night' },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: 'Dekabr tushumi eng yuqori' })).toBeTruthy();
    const bars = [...container.querySelectorAll<HTMLElement>('[data-tone]')];
    expect(bars.map((b) => b.style.height)).toEqual(['50%', '75%', '100%']);
    expect(bars.map((b) => b.dataset['tone'])).toEqual(['muted', 'muted', 'night']);
    expect(screen.getByText('30')).toBeTruthy();
  });

  it('boʻsh holat: hamma qiymat nol — ustunlar nol balandlikda, yiqilmaydi', () => {
    const { container } = render(
      <Bars label="Hali tushum yoʻq" items={[{ label: 'Yan', value: 0n }]} />,
    );
    expect(container.querySelector<HTMLElement>('[data-tone]')?.style.height).toBe('0%');
  });
});

describe('Meter', () => {
  it('sanoq nom bilan, toʻldirilgan qism ulushga teng', () => {
    render(<Meter value={9} max={12} label="12 oʻrindan 9 tasi band" />);
    const m = screen.getByRole('meter', { name: '12 oʻrindan 9 tasi band' });
    expect(m.getAttribute('aria-valuenow')).toBe('75');
    expect((m.firstElementChild as HTMLElement).style.width).toBe('75%');
  });
});
