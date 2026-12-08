import { botMessages as t } from '@lg/i18n';
import { type Context, InlineKeyboard, Keyboard } from 'grammy';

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

/** Raqam bazada yoʻq — kimligi soʻraladi: oʻquvchi kontakti soxta ota-ona soʻrovi yaratmasin (T-126). */
export async function askWhoAreYou(
  ctx: Context,
  phone: string,
  /** `false` — raqam allaqachon qoʻlda yozilgan, yana taklif qilinmaydi. */
  offerTyping = true,
): Promise<void> {
  const choice = new InlineKeyboard()
    .text(t.parentOnboarding.requestButton, 'guardian:request')
    .row()
    .text(t.studentLogin.enterCodeButton, 'student:enter_code');
  if (offerTyping) choice.row().text(t.parentOnboarding.typeButton, TYPE_PHONE_CB);
  await ctx.reply(
    `<b>${t.parentOnboarding.unknownPhoneTitle}</b>\n\n${t.parentOnboarding.unknownPhoneBody.replace('{phone}', escapeHtml(phone))}`,
    { parse_mode: 'HTML', reply_markup: choice },
  );
}
