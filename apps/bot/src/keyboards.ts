import { botMessages as t } from '@lg/i18n';
import { type Context, InlineKeyboard, Keyboard } from 'grammy';

export const escapeHtml = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Raqam soʻrash klaviaturasi: Telegram raqamini ulashish yoki (T-223) qoʻlda yozish — Telegram
 * raqami hozir ishlatiladigan raqam boʻlmasligi mumkin.
 */
export const shareKeyboard = (): Keyboard =>
  new Keyboard()
    .requestContact(t.parentOnboarding.shareButton)
    .row()
    .text(t.parentOnboarding.typeButton)
    .resized()
    .oneTime();

/** Raqam bazada yoʻq — kimligi soʻraladi: oʻquvchi kontakti soxta ota-ona soʻrovi yaratmasin (T-126). */
export async function askWhoAreYou(ctx: Context, phone: string): Promise<void> {
  const choice = new InlineKeyboard()
    .text(t.parentOnboarding.requestButton, 'guardian:request')
    .row()
    .text(t.studentLogin.enterCodeButton, 'student:enter_code');
  await ctx.reply(
    `<b>${t.parentOnboarding.unknownPhoneTitle}</b>\n\n${t.parentOnboarding.unknownPhoneBody.replace('{phone}', escapeHtml(phone))}`,
    { parse_mode: 'HTML', reply_markup: choice },
  );
}
