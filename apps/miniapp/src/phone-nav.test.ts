import { House, LayoutGrid, Users } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { MENU_PATH, phoneNav } from './phone-nav.js';

const tabs = [
  { screen: 'X', to: '/', label: 'Bugun', icon: House },
  { screen: 'X', to: '/staff/search', label: 'Oʻquvchilar', icon: Users },
  { screen: 'X', to: MENU_PATH, label: 'Menyu', icon: LayoutGrid },
];
const staffSide = [
  { key: 'main', items: tabs.slice(0, 2) },
  { key: 'money', title: 'Pul', items: [] },
];

describe('Telefonda «☰» yon panel (egasi, 2026-12-14)', () => {
  it('xodim telefonda: «Menyu» tabi yoʻq, yon panel bor', () => {
    const r = phoneNav({ tabs, side: staffSide }, false);
    expect(r.drawer).toBe(true);
    expect(r.tabs.map((x) => x.to)).toEqual(['/', '/staff/search']);
  });

  it('kompyuterda va xodim boʻlmaganda — oʻzgarmaydi', () => {
    expect(phoneNav({ tabs, side: staffSide }, true)).toMatchObject({ drawer: false, tabs });
    const one = [{ key: 'main', items: tabs }];
    expect(phoneNav({ tabs, side: one }, false)).toMatchObject({ drawer: false, tabs });
  });
});
