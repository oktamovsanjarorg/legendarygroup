import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressChart } from './progress-chart.js';

afterEach(cleanup);

const POINTS = [
  { label: 'okt', detail: 'oktabr, 2026', value: 80 },
  { label: 'noy', detail: 'noyabr, 2026', value: 95 },
];

describe('ProgressChart (42-band: bosiladigan nuqtalar)', () => {
  it('nuqtani bosish — toʻliq nomi va qiymati koʻrinadi', () => {
    render(<ProgressChart points={POINTS} max={100} unit="%" emptyLabel="—" summary="Davomat" />);
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'oktabr, 2026: 80%' }));
    expect(screen.getByRole('status').textContent).toContain('oktabr, 2026');
    expect(screen.getByRole('status').textContent).toContain('80%');
    fireEvent.keyDown(screen.getByRole('button', { name: 'noyabr, 2026: 95%' }), { key: 'Enter' });
    expect(screen.getByRole('status').textContent).toContain('95%');
  });

  it('maʼlumot boʻlmasa — boʻsh yozuv', () => {
    render(<ProgressChart points={[]} max={100} emptyLabel="Hali yoʻq" summary="x" />);
    expect(screen.getByText('Hali yoʻq')).toBeTruthy();
  });
});
