import { AA_UI, contrastRatio } from '@lg/ui-core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Wallet } from 'lucide-react';
import { QuickActions } from './action-tile.js';
import { Avatar } from './avatar.js';
import { BarRow, barTone } from './bar-row.js';
import { HeroCard } from './hero-card.js';
import { TONE_COLORS } from './icon-tone.js';
import { LessonRow, RowButton } from './lesson-row.js';
import { NowCard } from './now-card.js';
import { RingRow } from './ring.js';
import { ListItem, Section } from './section.js';

describe('Yangi koʻrinish qismlari (T-550)', () => {
  it.each(Object.entries(TONE_COLORS))('%s: oq ikonka kontrasti yetarli', (_, color) => {
    expect(contrastRatio('#ffffff', color)).toBeGreaterThanOrEqual(AA_UI);
  });

  it('avatar: ikki bosh harf; bir ism — doim bir rang; ekran oʻquvchisidan yashirin', () => {
    const { container } = render(
      <>
        <Avatar name="Tursunova Malika Akmalovna" />
        <Avatar name="Tursunova Malika Akmalovna" size="lg" />
        <Avatar name="Oʻktam" />
      </>,
    );
    const [a, b, c] = [...container.querySelectorAll('span')];
    expect(a?.textContent).toBe('TM');
    expect(a?.style.backgroundColor).toBe(b?.style.backgroundColor);
    expect(c?.textContent).toBe('O');
    expect(a?.getAttribute('aria-hidden')).toBe('true');
  });

  it('dars qatori: qator va ichidagi tugma alohida bosiladi', async () => {
    const open = vi.fn();
    const mark = vi.fn();
    render(
      <ul>
        <LessonRow
          start="09:00"
          end="10:30"
          title="9-A matematika"
          tone="attention"
          onClick={open}
          after={<RowButton onClick={mark}>Belgilash</RowButton>}
        />
      </ul>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Belgilash' }));
    expect(mark).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '09:00 · 9-A matematika' }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('bosh karta va halqa: qiymat matn bilan; bosilsa — oʻz roʻyxati', async () => {
    const pay = vi.fn();
    const attention = vi.fn();
    render(
      <>
        <HeroCard
          cells={[{ key: 'p', value: '800 000', label: 'soʻm bugun tushdi', onClick: pay }]}
        />
        <RingRow
          items={[
            { label: 'Davomat', text: '89,5%', percent: 89.5, tone: 'warning' },
            { label: 'Eʼtibor kerak', text: '12', tone: 'danger', onClick: attention },
          ]}
        />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: /800 000/ }));
    await userEvent.click(screen.getByRole('button', { name: /12.*Eʼtibor kerak/ }));
    expect(pay).toHaveBeenCalledOnce();
    expect(attention).toHaveBeenCalledOnce();
    expect(screen.getByText('89,5%')).toBeTruthy();
  });

  it('chiziqli qator: chiziq 0…100 dan chiqmaydi; ranglar aylanadi', () => {
    const { container } = render(
      <ul>
        <BarRow title="9-A" value="6 400 000 soʻm" percent={140} />
      </ul>,
    );
    expect(container.querySelector<HTMLElement>('[style*="width"]')?.style.width).toBe('100%');
    expect(barTone(7)).toBe(barTone(0));
  });

  it('boʻlim sarlavhasidagi havola va qator soni', async () => {
    const all = vi.fn();
    render(
      <Section title="Bugungi darslar" action={{ label: 'Jadval', onClick: all }}>
        <ListItem title="Xabarlar" count={3} />
      </Section>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Jadval' }));
    expect(all).toHaveBeenCalledOnce();
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('T-573: ikki ustun — faqat keng kartada; oʻngda ochiq qator va dars belgilangan', () => {
    const { container } = render(
      <Section columns>
        <ListItem title="Aliyev Jasur" selected onClick={vi.fn()} />
        <ListItem title="Berdiyev Islom" onClick={vi.fn()} />
        <LessonRow start="09:00" title="7-V" tone="done" selected onClick={vi.fn()} />
      </Section>,
    );
    const current = (name: RegExp) =>
      screen.getByRole('button', { name }).getAttribute('aria-current');
    expect(current(/Aliyev/)).toBe('true');
    expect(current(/Berdiyev/)).toBeNull();
    expect(current(/7-V/)).toBe('true');
    // Telefonda konteyner yoʻq — ustunlar ham yoʻq.
    expect(container.querySelector('section')?.className).toContain('desk:@container');
    expect(container.querySelector('ul')?.className).toContain('@2xl:columns-2');
  });

  it('koʻk karta: tugmasi boʻlsa faqat tugma, boʻlmasa kartaning oʻzi bosiladi (T-557)', async () => {
    const open = vi.fn();
    const card = { label: 'Dars ketyapti', title: 'Ingliz tili B1', subtitle: '2-xona' };
    const { rerender } = render(<NowCard {...card} action="Davomatni belgilash" onClick={open} />);
    await userEvent.click(screen.getByRole('button', { name: 'Davomatni belgilash' }));
    rerender(<NowCard {...card} onClick={open} />);
    await userEvent.click(screen.getByRole('button', { name: /Ingliz tili B1/ }));
    expect(open).toHaveBeenCalledTimes(2);
  });
});

describe('QuickActions (T-582)', () => {
  const items = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ key: String(i), label: `Ish ${i}`, icon: Wallet }));

  it.each([
    [3, 'grid-cols-3'],
    [5, 'grid-cols-6'],
  ])('%i tugma: tor telefonda ham boʻsh katak qolmaydi', (n, cols) => {
    const { container, unmount } = render(<QuickActions oneRow items={items(n)} />);
    const classes = (container.firstChild as HTMLElement).className.split(' ');
    expect(classes).toContain(cols);
    expect(classes).not.toContain('grid-cols-2');
    unmount();
  });
});
