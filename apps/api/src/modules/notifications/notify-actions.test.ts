import { describe, expect, it } from 'vitest';
import { appUrl, primaryButton } from './notify-actions.js';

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

describe('primaryButton (T-262): ish tugmasi va deep link', () => {
  const BASE = 'https://app.example.uz/miniapp/';
  const SID = '01a2b3c4-0000-7000-8000-000000000001';
  const link = (url: string) => new URL(url).searchParams.get('startapp');

  it('test natijasi — «Natijani koʻrish», farzand hisoboti', () => {
    const b = primaryButton(BASE, 'test_results_published', { studentId: SID });
    expect(b.text).toBe('Natijani koʻrish');
    expect(link(b.web_app.url)).toBe(`rep_${SID}`);
  });
  it('natija oʻzgardi, studentId yoʻq — oʻz natijalari (oʻquvchi ham ochadi)', () => {
    const b = primaryButton(BASE, 'test_result_changed', {});
    expect(link(b.web_app.url)).toBe('myres');
  });
  it('qarz eslatmasi — «Toʻlash»', () => {
    const b = primaryButton(BASE, 'billing_reminder', { studentId: SID });
    expect(b.text).toBe('Toʻlash');
    expect(link(b.web_app.url)).toBe(`pay_${SID}`);
  });
  it('markaz javobi va kelmadi — «Javob yozish» → yozishma', () => {
    for (const t of ['chat_reply', 'attendance_absent'] as const) {
      const b = primaryButton(BASE, t, {});
      expect(b.text).toBe('Javob yozish');
      expect(link(b.web_app.url)).toBe('msg');
    }
  });
  it('test ochildi — «Testni boshlash», payload.appLink ustun', () => {
    const b = primaryButton(BASE, 'online_test_opened', { appLink: 'otst_x1' });
    expect(b.text).toBe('Testni boshlash');
    expect(link(b.web_app.url)).toBe('otst_x1');
  });
  it('eʼlon va xodim xabari — «Ilovani ochish», havolasiz', () => {
    for (const t of ['announcement', 'staff_task', undefined] as const) {
      const b = primaryButton(BASE, t, {});
      expect(b.text).toBe('Ilovani ochish');
      expect(b.web_app.url).toBe(BASE);
    }
  });
  it('notoʻgʻri studentId — deep link yoʻq', () => {
    expect(primaryButton(BASE, 'billing_reminder', { studentId: 'a b' }).web_app.url).toBe(BASE);
  });
});
