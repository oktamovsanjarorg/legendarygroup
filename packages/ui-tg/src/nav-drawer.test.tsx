import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Users } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MenuButton, NavDrawer } from './nav-drawer.js';

afterEach(cleanup);
const groups = [{ key: 'main', items: [{ to: '/a', label: 'Oʻquvchilar', icon: Users }] }];

describe('NavDrawer (telefonda yon panel)', () => {
  it('yopiq — hech narsa; ☰ bosilsa ochiladi', () => {
    const onClick = vi.fn();
    render(<MenuButton label="Menyu" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Menyu' }));
    expect(onClick).toHaveBeenCalled();
    cleanup();
    render(
      <NavDrawer
        open={false}
        onClose={vi.fn()}
        groups={groups}
        active="/"
        onSelect={vi.fn()}
        closeLabel="Yopish"
      />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('T-530: yigʻiq boʻlim — son belgisi bilan yopiq; bosilsa ochiladi, qayta ochilganda yana yopiq', () => {
    localStorage.clear();
    const fold = {
      key: 'other',
      title: 'Boshqa boʻlimlar',
      fold: true,
      items: [{ to: '/k', label: 'Kassa', icon: Users, badge: 2 }],
    };
    const drawer = (active: string) => (
      <NavDrawer
        open
        onClose={vi.fn()}
        groups={[...groups, fold]}
        active={active}
        onSelect={vi.fn()}
        closeLabel="Yopish"
      />
    );
    render(drawer('/a'));
    const head = screen.getByRole('button', { name: /Boshqa boʻlimlar/ });
    expect(head.textContent).toContain('2');
    expect(screen.queryByText('Kassa')).toBeNull();
    fireEvent.click(head);
    expect(screen.getByText('Kassa')).toBeTruthy();
    cleanup();
    render(drawer('/a'));
    expect(screen.queryByText('Kassa')).toBeNull();
    cleanup();
    render(drawer('/k')); // shu boʻlimda turibdi — ochiq koʻrinadi
    expect(screen.getByText('Kassa')).toBeTruthy();
  });

  it('band tanlansa — yopiladi va oʻtadi; Escape va ✕ — yopadi', () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();
    render(
      <NavDrawer
        open
        onClose={onClose}
        groups={groups}
        active="/"
        onSelect={onSelect}
        closeLabel="Yopish"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Oʻquvchilar/ }));
    expect(onSelect).toHaveBeenCalledWith(groups[0]!.items[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Yopish' })[0]!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
