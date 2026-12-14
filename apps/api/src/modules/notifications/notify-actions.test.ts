import { describe, expect, it } from 'vitest';
import { appUrl } from './notify-actions.js';

describe('appUrl (T-276)', () => {
  const BASE = 'https://app.example.uz/miniapp/';
  it('toʻgʻri havola — startapp qoʻshiladi', () => {
    expect(appUrl(BASE, 'otst_01a2b3c4-0000')).toBe(`${BASE}?startapp=otst_01a2b3c4-0000`);
    expect(appUrl(`${BASE}?v=2`, 'otst_x')).toBe(`${BASE}?v=2&startapp=otst_x`);
  });
  it('yoʻq yoki notoʻgʻri — oʻzgarishsiz', () => {
    expect(appUrl(BASE, undefined)).toBe(BASE);
    expect(appUrl(BASE, 'a b&c')).toBe(BASE);
    expect(appUrl(BASE, 'x'.repeat(65))).toBe(BASE);
  });
});
