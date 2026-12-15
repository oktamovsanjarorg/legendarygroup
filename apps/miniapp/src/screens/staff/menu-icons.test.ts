import { describe, expect, it } from 'vitest';
import { STAFF_MENU } from '../../data/staff-menu.js';
import { SECTION_TONES, STAFF_ICONS, toneOf } from './menu-icons.js';

describe('Boʻlim ranglari (egasi, 2026-12-15)', () => {
  it('har band — ikonka va oʻz boʻlimi rangi; Pul — yashil, Aloqa — sariq', () => {
    for (const i of STAFF_MENU) {
      expect(STAFF_ICONS[i.key]).toBeTruthy();
      expect(toneOf(i.key)).toBe(SECTION_TONES[i.section]);
    }
    expect(toneOf('pay')).toBe('green');
    expect(toneOf('chat')).toBe('amber');
  });

  it('qoʻshni boʻlimlar bir xil rangda emas', () => {
    const tones = Object.values(SECTION_TONES);
    expect(new Set(tones).size).toBe(tones.length);
  });
});
