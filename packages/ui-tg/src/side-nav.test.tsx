import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { House, Users, Wallet } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeItem, SideNav, type SideNavGroup } from './side-nav.js';
import { QuickActions } from './action-tile.js';

afterEach(cleanup);

const GROUPS: SideNavGroup[] = [
  {
    key: 'main',
    items: [
      { to: '/', label: 'Bugun', icon: House },
      { to: '/staff/search', label: 'Oʻquvchilar', icon: Users },
    ],
  },
  {
    key: 'money',
    title: 'Pul',
    items: [{ to: '/staff/pay', label: 'Toʻlov', icon: Wallet, badge: 3 }],
  },
];

describe('SideNav (T-164, Q-113)', () => {
  it('eng uzun mos yoʻl faol; «/» faqat aynan bosh sahifada', () => {
    expect(activeItem(GROUPS, '/')).toBe('/');
    expect(activeItem(GROUPS, '/staff/pay')).toBe('/staff/pay');
    expect(activeItem(GROUPS, '/staff/search/x')).toBe('/staff/search');
    expect(activeItem(GROUPS, '/staff/student/1')).toBeNull();
  });

  it('guruh yigʻilgan: sarlavhada kutayotganlar soni; ochilsa — band; faol bandni qayta bosish — hech narsa', () => {
    localStorage.clear();
    const onSelect = vi.fn();
    render(<SideNav groups={GROUPS} active="/" onSelect={onSelect} />);
    expect(screen.queryByText('Toʻlov')).toBeNull();
    expect(screen.getByText('3')).toBeTruthy();
    fireEvent.click(screen.getByText('Bugun'));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Pul/ }));
    fireEvent.click(screen.getByText('Toʻlov'));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ to: '/staff/pay' }));
    expect(localStorage.getItem('lg_side_open')).toBe('["money"]');
  });

  it('faol band turgan guruh doim ochiq; qidiruv tugmasi', () => {
    localStorage.clear();
    const onSearch = vi.fn();
    render(
      <SideNav
        groups={GROUPS}
        active="/staff/pay"
        onSelect={vi.fn()}
        search={{ label: 'Qidirish', hint: 'Ctrl K', onClick: onSearch }}
      />,
    );
    expect(screen.getByText('Toʻlov').closest('button')?.getAttribute('aria-current')).toBe('page');
    fireEvent.click(screen.getByText('Qidirish'));
    expect(onSearch).toHaveBeenCalledOnce();
  });
});

describe('SideNav (redesign: tun paneli)', () => {
  it('panel tun rangida; ichida semantik ranglar tun qiymatlarida (brand/footer oʻqiladi)', () => {
    render(
      <SideNav
        groups={[{ key: 'm', items: [{ to: '/', label: 'Bugun', icon: House, tone: 'blue' }] }]}
        active="/"
        onSelect={vi.fn()}
        brand={<span className="text-text">Legendary Academy</span>}
      />,
    );
    const nav = screen.getByRole('navigation');
    expect(nav.className).toContain('bg-night');
    expect(nav.style.getPropertyValue('--color-text')).toBe('var(--lg-night-text)');
    const on = screen.getByRole('button', { name: 'Bugun' });
    expect(on.getAttribute('aria-current')).toBe('page');
    expect(on.className).toContain('var(--color-light)');
    // Rangli ikonka katagi yoʻq: `tone` berilsa ham oddiy ikonka.
    expect(on.querySelector('span > svg')).toBeNull();
  });
});

describe('QuickActions (Q-113)', () => {
  it('boʻsh roʻyxat — hech narsa; bosilsa amal', () => {
    const { container } = render(<QuickActions items={[]} />);
    expect(container.innerHTML).toBe('');
    const onClick = vi.fn();
    render(
      <QuickActions items={[{ key: 'pay', label: 'Toʻlov', icon: Wallet, badge: 2, onClick }]} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Toʻlov (2)' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('PassiveControls va toʻliq ekran (T-164)', () => {
  it('passiv hududdagi MainButton Telegram tugmasini egallamaydi', async () => {
    const { createFakeWebApp } = await import('./testing.js');
    const { TelegramProvider } = await import('./provider.js');
    const { PassiveControls, useMainButton } = await import('./controls.js');
    const wa = createFakeWebApp();
    function Btn({ text }: { text: string }) {
      useMainButton({ text, onClick: () => undefined });
      return null;
    }
    render(
      <TelegramProvider webApp={wa}>
        <PassiveControls>
          <Btn text="Roʻyxat" />
        </PassiveControls>
        <Btn text="Saqlash" />
      </TelegramProvider>,
    );
    expect(wa.MainButton.params.text).toBe('Saqlash');
  });

  it('kompyuterda bir marta toʻliq ekran soʻraladi; telefonda — yoʻq', async () => {
    const { createFakeWebApp } = await import('./testing.js');
    const { useDesktopFullscreen } = await import('./desk.js');
    function Probe({ wa }: { wa: ReturnType<typeof createFakeWebApp> }) {
      useDesktopFullscreen(wa, true);
      return null;
    }
    const desk = createFakeWebApp();
    render(<Probe wa={desk} />);
    expect(desk.fullscreenRequests).toBe(1);
    const phone = Object.assign(createFakeWebApp(), { platform: 'android' });
    render(<Probe wa={phone} />);
    expect(phone.fullscreenRequests).toBe(0);
  });

  it('T-245: kichraytirilsa eslab qoladi — keyingi ochilishda toʻliq ekran soʻralmaydi', async () => {
    localStorage.clear();
    const { createFakeWebApp } = await import('./testing.js');
    const { useDesktopFullscreen, useFullscreenToggle } = await import('./desk.js');
    function Probe({ wa }: { wa: ReturnType<typeof createFakeWebApp> }) {
      useDesktopFullscreen(wa, true);
      const fs = useFullscreenToggle(wa);
      return <button onClick={fs?.toggle}>{fs?.full ? 'kichraytir' : 'kengaytir'}</button>;
    }
    const first = createFakeWebApp();
    const r = render(<Probe wa={first} />);
    fireEvent.click(r.getByText('kichraytir'));
    expect(first.isFullscreen).toBe(false);
    r.unmount();

    const second = createFakeWebApp();
    const r2 = render(<Probe wa={second} />);
    expect(second.fullscreenRequests).toBe(0);
    fireEvent.click(r2.getByText('kengaytir'));
    r2.unmount();

    const third = createFakeWebApp();
    render(<Probe wa={third} />);
    expect(third.fullscreenRequests).toBe(1);
  });
});
