import { botMessages as t } from '@lg/i18n';
import { Keyboard } from 'grammy';

export const escapeHtml = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Raqam soʻrash: bitta tugma — Telegram raqamini ulashish. Qoʻlda yozish (T-223) — faqat raqam
 * bazada topilmagandan keyin (egasi: «avval tekshirsin, boʻlmasa keyin kiritish chiqsin»).
 */
export const shareKeyboard = (): Keyboard =>
  new Keyboard().requestContact(t.parentOnboarding.shareButton).resized().oneTime();

/** Callback: «✍️ Boshqa raqamni yozish». */
export const TYPE_PHONE_CB = 'typed:start';
