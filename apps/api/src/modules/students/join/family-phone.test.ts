import { describe, expect, it } from 'vitest';
import { closestByName, sameName } from './family-phone.js';

describe('T-231 sameName: oʻquvchimi yoki ota-ona?', () => {
  it('tartib, katta-kichik harf, tutuq belgisi farqi — bir odam', () => {
    expect(sameName('dilnura allayarova', 'Allayarova Dilnura')).toBe(true);
    expect(sameName("Oʻktam G'aniyev", "G‘aniyev O'ktam")).toBe(true);
    expect(sameName('Dilnura Alayarova', 'Allayarova Dilnura')).toBe(true);
    expect(sameName('Dilnura Allayarova', 'Allayarova Dilnura Baxtiyor qizi')).toBe(true);
  });

  it('ota-ona: familiya bir xil, ism boshqa — boshqa odam', () => {
    expect(sameName('Gulnora Allayarova', 'Allayarova Dilnura')).toBe(false);
    expect(sameName('Baxtiyor Allayarov', 'Allayarova Dilnura')).toBe(false);
    expect(sameName('Ali Valiyev', 'Vali Valiyev')).toBe(false);
    expect(sameName('', 'Ali Valiyev')).toBe(false);
  });

  it('aka-uka bir raqamda: eng yaqin ism tanlanadi; teng — hech kim (ota-ona)', () => {
    const kids = [{ fullName: 'Aziz Karimov' }, { fullName: 'Aziza Karimova' }];
    expect(closestByName('Karimova Aziza', kids)).toBe(kids[1]);
    expect(closestByName('Aziz Karimov', kids)).toBe(kids[0]);
    expect(closestByName('Gulnora Karimova', kids)).toBeNull();
    const twins = [{ fullName: 'Ali Valiyev' }, { fullName: 'Ali Valiyev' }];
    expect(closestByName('Ali Valiyev', twins)).toBeNull();
  });
});
