import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LineChart } from './line-chart.js';

afterEach(cleanup);

const POINTS = [
  { label: '3-dek', detail: '3-dekabr', value: 80 },
  { label: '5', detail: '5-mavzu: kasrlar', value: 95.5 },
];
const base = { caption: 'Oʻrtacha, 2 ta baho', emptyLabel: 'Hali yoʻq' };

describe('LineChart (T-564)', () => {
  it('tepada izohi va oʻrtachasi; nuqta bosilsa — toʻliq nomi va qiymati', () => {
    render(<LineChart {...base} points={POINTS} total="88" unit="%" />);
    expect(screen.getByRole('region', { name: base.caption }).textContent).toContain('88');
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '3-dekabr: 80%' }));
    expect(screen.getByRole('status').textContent).toBe('3-dekabr80%');
    fireEvent.keyDown(screen.getByRole('button', { name: /kasrlar/ }), { key: 'Enter' });
    expect(screen.getByRole('status').textContent).toContain('95,5%');
  });

  it('boʻsh — yozuv; bitta nuqta — chiziqsiz, oʻrtada', () => {
    const { container, rerender } = render(<LineChart {...base} points={[]} />);
    expect(screen.getByText('Hali yoʻq')).toBeTruthy();
    rerender(<LineChart {...base} points={POINTS.slice(0, 1)} />);
    expect(container.querySelector('polyline')).toBeNull();
    expect(container.querySelector('circle')?.getAttribute('cx')).toBe('161');
  });

  it('shkala: hammasi yuqori — 100/80/60; past baho bor — noldan; 5 baholik — 5/4/3', () => {
    const scale = (value: number, max?: number) => {
      const { container } = render(
        <LineChart {...base} points={[{ label: 'a', value }]} max={max ?? 100} />,
      );
      const out = [...container.querySelectorAll('line + text')].map((x) => x.textContent);
      cleanup();
      return out;
    };
    expect(scale(75)).toEqual(['100', '80', '60']);
    expect(scale(20)).toEqual(['100', '50', '0']);
    expect(scale(4, 5)).toEqual(['5', '4', '3']);
  });
});
