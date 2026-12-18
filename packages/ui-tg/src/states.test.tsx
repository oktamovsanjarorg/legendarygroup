import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Inbox } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListItem, Section } from './section.js';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingState,
  OfflineBanner,
  StateShell,
} from './states.js';
import { StatusChip } from './status-chip.js';
import { Tag } from './tag.js';

afterEach(cleanup);

describe('5 holat (redesign: rasm va ikonkasiz, matn + bitta amal)', () => {
  it('boʻsh: sarlavha, izoh va amal; ikonka yoʻq (eski `icon` ham chizilmaydi)', () => {
    const { container } = render(
      <>
        <EmptyState title="Hali test yoʻq" hint="Ustoz test ochganda shu yerda chiqadi." />
        <StateShell icon={<Inbox />} title="Yuborildi" />
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Hali test yoʻq' })).toBeTruthy();
    expect(screen.getByText('Ustoz test ochganda shu yerda chiqadi.')).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('xato: «Qayta urinish» bosiladi, soʻrov kodi tafsilotda', async () => {
    const onRetry = vi.fn();
    const { container } = render(
      <ErrorState message="Maʼlumot yuklanmadi" requestId="req_8f2c1a" onRetry={onRetry} />,
    );
    await userEvent.click(screen.getByRole('button', { name: t.states.retry }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByText('req_8f2c1a')).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('yuklanmoqda, offline, ruxsat yoʻq: holat ekran oʻquvchiga nomi bilan', async () => {
    const onHome = vi.fn();
    render(
      <>
        <LoadingState rows={3} />
        <OfflineBanner />
        <ForbiddenState onHome={onHome} />
      </>,
    );
    const [loading, offline] = screen.getAllByRole('status');
    expect(loading?.getAttribute('aria-label')).toBe(t.states.loading);
    expect(loading?.children.length).toBe(4);
    expect(offline?.textContent).toBe(t.states.offline);
    await userEvent.click(screen.getByRole('button', { name: t.states.forbiddenAction }));
    expect(onHome).toHaveBeenCalledOnce();
  });
});

describe('Section, ListItem, Tag', () => {
  it('boʻlim nomi — sarlavha; bosiladigan qator — tugma, oddiy qator — yoʻq', async () => {
    const onClick = vi.fn();
    render(
      <Section title="Guruhlar" footer="2 ta guruh">
        <ListItem title="IELTS 6.0" subtitle="Du, Chor, Ju" after="12" chevron onClick={onClick} />
        <ListItem title="CEFR B1" after={<Tag tone="danger">3 qarzdor</Tag>} />
      </Section>,
    );
    expect(screen.getByRole('heading', { name: 'Guruhlar' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: /IELTS 6.0/ }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByText('3 qarzdor').className).toContain('text-danger');
  });

  it('Tag va StatusChip bir xil rang juftlarida (kontrast `ui-core` testida)', () => {
    render(
      <>
        <Tag tone="light">Kechikdi</Tag>
        <StatusChip tone="warning">15 daqiqa kech</StatusChip>
      </>,
    );
    for (const text of ['Kechikdi', '15 daqiqa kech'])
      expect(screen.getByText(text).className).toContain('bg-warning-bg text-warning');
  });
});
