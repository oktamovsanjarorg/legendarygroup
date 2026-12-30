import type { ArchivedItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ArchiveView } from './archive.js';

const item = (over: Partial<ArchivedItem>): ArchivedItem => ({
  id: 'a1',
  title: '',
  archivedAt: '2026-12-30T10:00:00.000Z',
  archivedBy: 'Direktor',
  ...over,
});

describe('T-605 «Arxiv»', () => {
  it('boʻsh arxiv', () => {
    render(<ArchiveView groups={[{ kind: 'expense', items: [] }]} onRestore={vi.fn()} />);
    expect(screen.getByText(t.archive.empty)).toBeDefined();
  });

  it('izohsiz xarajat toifa nomi bilan; bosilsa soʻraydi, keyin qaytaradi', () => {
    const onRestore = vi.fn();
    render(
      <ArchiveView
        groups={[
          { kind: 'expense', items: [item({ category: 'rent', amount: '250000' })] },
          { kind: 'payment_card', items: [item({ id: 'c1', title: '8600000000000001' })] },
        ]}
        onRestore={onRestore}
      />,
    );
    expect(screen.getByText('8600 0000 0000 0001')).toBeDefined();
    fireEvent.click(screen.getByText(t.fin.categories.rent));
    expect(onRestore).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.archive.restore }));
    expect(onRestore).toHaveBeenCalledWith('expense', 'a1');
  });
});
