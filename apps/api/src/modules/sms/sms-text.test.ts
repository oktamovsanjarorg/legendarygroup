import { describe, expect, it } from 'vitest';
import { maskPhone } from './sms-sender.js';
import { smsSenderFor } from './sms.module.js';
import { isGsm7, segmentLimit, smsText } from './sms-text.js';

describe('T-314 smsText: bitta segment, GSM-7', () => {
  it('oʻzbek lotinidagi ʻ ʼ « » — ASCII ga: xabar 160 belgilik segmentda qoladi', () => {
    const text = smsText({
      title: 'Darsga kelmadi',
      body: 'Farzandingiz Oʻktam bugun «Matematika» darsiga kelmadi — maʼlumot uchun.',
    });
    expect(text).toBe(
      'Darsga kelmadi. Farzandingiz O\'ktam bugun "Matematika" darsiga kelmadi - ma\'lumot uchun.',
    );
    expect(isGsm7(text)).toBe(true);
    expect(segmentLimit(text)).toBe(160);
  });

  it('uzun matn 160 belgida kesiladi; HTML va ortiqcha boʻshliq olib tashlanadi', () => {
    const text = smsText({ title: '', body: `<b>Qarz</b>\n\n${'a '.repeat(120)}` });
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.length).toBeGreaterThan(155);
    expect(text.endsWith('...')).toBe(true);
    expect(text.startsWith('Qarz a a')).toBe(true);
  });

  it('kirill — UCS-2: chegara 70', () => {
    const text = smsText({ title: '', body: 'Ш'.repeat(100) });
    expect(segmentLimit('Ш')).toBe(70);
    expect(text.length).toBe(70);
  });
});

describe('T-314 SMS sozlamasi', () => {
  it('off — yuboruvchi yoʻq (kanal oʻchiq); log — LogSmsSender', async () => {
    expect(smsSenderFor('off')).toBeNull();
    const log = smsSenderFor('log');
    expect(log?.name).toBe('log');
    expect((await log!.send('+998901234567', 'salom')).providerId).toMatch(/^log-/u);
  });

  it('telefon logda yashiriladi', () => {
    expect(maskPhone('+998901234567')).toBe('+998•••••67');
    expect(maskPhone('123')).toBe('•••');
  });
});
