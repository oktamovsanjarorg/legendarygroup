import { describe, expect, it } from 'vitest';
import { guardianMessages } from './miniapp-guardian.js';

describe('T-546 (Q-42): ota-ona ilovasi matnlari', () => {
  it('oʻquvchining oʻrni va reytingi tilga olinmaydi', () => {
    expect(JSON.stringify(guardianMessages)).not.toMatch(/reyting|oʻrni\b|oʻrin\b/iu);
  });
});
