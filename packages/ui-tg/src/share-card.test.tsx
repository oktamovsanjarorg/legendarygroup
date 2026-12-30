import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ShareCard } from './share-card.js';

afterEach(cleanup);

describe('ShareCard', () => {
  it('har boʻlak nomi, qiymati va foizi matn bilan yoziladi (rang yagona belgi emas)', () => {
    render(
      <ShareCard
        items={[
          { key: 'a', label: 'Naqd', value: '9 900 000', percent: 100, tone: 'green' },
          { key: 'b', label: 'Karta', value: '0', percent: 0, tone: 'blue' },
        ]}
      />,
    );
    const rows = screen.getAllByRole('listitem').map((x) => x.textContent);
    expect(rows).toEqual(['Naqd9 900 000100%', 'Karta00%']);
  });
});
