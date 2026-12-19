import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuestionCards } from './question-cards.js';

afterEach(cleanup);

describe('F-07 oʻquvchi: savollar ilovada', () => {
  it('variant tanlash va qayta bosib oʻchirish; rasm koʻrinadi', async () => {
    const onSet = vi.fn();
    const qs = [
      { q: 1, text: '2+2?', options: ['3', '4'], imageUrl: 'https://x/img.png' },
      { q: 2, text: 'Poytaxt?', options: ['Toshkent', 'Buxoro'], imageUrl: null },
    ];
    const { container } = render(
      <QuestionCards questions={qs} answers={{ '2': 'a' }} onSet={onSet} />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://x/img.png');
    const u = userEvent.setup();
    await u.click(screen.getAllByRole('button', { name: /4/u })[0]!);
    expect(onSet).toHaveBeenLastCalledWith({ '1': 'b' });
    await u.click(screen.getByRole('button', { name: /Toshkent/u }));
    expect(onSet).toHaveBeenLastCalledWith({ '2': null });
  });
});
