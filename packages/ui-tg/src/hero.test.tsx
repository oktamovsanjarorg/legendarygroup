import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Hero } from './hero.js';
import { NurLegend, NurStrip } from './nur-strip.js';

describe('Hero', () => {
  it('yorliq, sarlavha va izoh; amal va sonlar boʻlmasa — chiqmaydi', () => {
    render(<Hero label="Bugungi dars" title="Dars 14:00 da" hint="IELTS 6.0, 3-xona" />);
    expect(screen.getByRole('heading', { name: 'Dars 14:00 da' })).toBeTruthy();
    expect(screen.getByText('Bugungi dars')).toBeTruthy();
    expect(screen.getByText('IELTS 6.0, 3-xona')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('definition')).toBeNull();
  });

  it('amal: tugma nomi bilan bosiladi; `alert` belgilanadi', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Hero title="Darsga kelmadi" alert action={{ label: 'Ustozga yozish', onClick }} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ustozga yozish' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(container.querySelector('section')?.hasAttribute('data-alert')).toBe(true);
  });

  it('juft sonlar: har son oʻz yorligʻi bilan', () => {
    render(
      <Hero
        title="12 400 000"
        size="xl"
        stats={[
          { value: '118', label: 'toʻlagan' },
          { value: '5', label: 'qarzdor' },
        ]}
      />,
    );
    expect(screen.getAllByRole('term').map((e) => e.textContent)).toEqual(['toʻlagan', 'qarzdor']);
    expect(screen.getAllByRole('definition').map((e) => e.textContent)).toEqual(['118', '5']);
  });
});

describe('NurStrip', () => {
  it('har dars — bitta belgi; xulosa ekran oʻquvchiga soʻz bilan', () => {
    render(<NurStrip marks={['on', 'half', 'off', 'none']} label="3 darsdan 2 tasiga keldi" />);
    const strip = screen.getByRole('img', { name: '3 darsdan 2 tasiga keldi' });
    expect([...strip.children].map((c) => c.getAttribute('data-mark'))).toEqual([
      'on',
      'half',
      'off',
      'none',
    ]);
  });

  it('holat shakl bilan ham farqlanadi: toʻrt belgining koʻrinishi har xil', () => {
    for (const on of ['paper', 'night'] as const) {
      const { container, unmount } = render(
        <NurStrip marks={['on', 'half', 'off', 'none']} label="x" on={on} />,
      );
      const looks = [...container.querySelectorAll('[data-mark]')].map(
        (c) => c.className + c.innerHTML,
      );
      expect(new Set(looks).size).toBe(4);
      unmount();
    }
  });

  it('nur — matn rangi emas: hech bir belgida `text-light` yoʻq', () => {
    const { container } = render(
      <NurLegend
        on="night"
        items={[
          { mark: 'on', label: 'keldi' },
          { mark: 'off', label: 'kelmadi' },
        ]}
      />,
    );
    expect(container.innerHTML).not.toContain('text-light');
    expect(screen.getAllByRole('listitem').map((e) => e.textContent)).toEqual(['keldi', 'kelmadi']);
  });
});
