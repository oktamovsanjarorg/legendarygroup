import { describe, expect, it } from 'vitest';
import { STAFF_MENU, staffMenuFor } from '../../data/staff-menu.js';
import { ROLE_PERMISSIONS } from '@lg/contracts';
import { STAFF_ICONS, toneOf } from './menu-icons.js';

describe('Band belgilari va ranglari (Sanjar, 2026-12-29)', () => {
  it('har bandda ikonka; bitta roʻyxatda ikonka takrorlanmaydi', () => {
    const { more, money, other } = staffMenuFor(ROLE_PERMISSIONS.director);
    for (const items of [more.flatMap((g) => g.items), money, other.flatMap((g) => g.items)]) {
      const icons = items.map((i) => STAFF_ICONS[i.key]);
      expect(icons.every(Boolean)).toBe(true);
      expect(new Set(icons).size).toBe(icons.length);
    }
  });

  it('bitta boʻlimdagi qoʻshni bandlar har xil rangda', () => {
    const { more, money, other } = staffMenuFor(ROLE_PERMISSIONS.director);
    for (const items of [...more, { items: money }, ...other].map((g) => g.items))
      items.slice(1).forEach((i, n) => expect(toneOf(i.key)).not.toBe(toneOf(items[n]!.key)));
    expect(STAFF_MENU.every((i) => toneOf(i.key))).toBe(true);
  });
});
