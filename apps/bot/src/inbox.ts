import type { BotChatInboxResult, ChatMediaKind } from '@lg/contracts';
import { chatMessages as t } from '@lg/i18n';
import type { Bot, Context } from 'grammy';
import type { InternalApi } from './internal-api.js';

type Message = NonNullable<Context['message']>;

/** Telegram xabaridan media: eng katta rasm, ovoz, video, fayl, audio. */
export function mediaOf(m: Message): { kind: ChatMediaKind; fileId: string } | null {
  const photo = m.photo?.at(-1);
  if (photo) return { kind: 'photo', fileId: photo.file_id };
  if (m.voice) return { kind: 'voice', fileId: m.voice.file_id };
  if (m.video) return { kind: 'video', fileId: m.video.file_id };
  if (m.document) return { kind: 'document', fileId: m.document.file_id };
  if (m.audio) return { kind: 'audio', fileId: m.audio.file_id };
  return null;
}

/** Yozishmaga sigʻmaydigan turlar (stiker, dumaloq video, joylashuv…). */
const isUnsupported = (m: Message): boolean =>
  Boolean(m.sticker ?? m.video_note ?? m.location ?? m.contact ?? m.poll ?? m.animation);

/** API javobidan botning qisqa javobi (`null` — jim). */
function answerOf(r: BotChatInboxResult): string | null {
  switch (r.status) {
    case 'ack':
      return r.receiptHint ? `${t.bot.delivered}\n\n${t.bot.receiptHint}` : t.bot.delivered;
    case 'ok':
      return r.receiptHint ? t.bot.receiptHint : null;
    case 'sent':
      return t.bot.sent.replace('{name}', r.name ?? '');
    case 'unsupported':
      return t.bot.unsupported;
    case 'gone':
      return t.bot.replyGone;
    case 'unreachable':
      return t.bot.unreachable;
    default:
      return null;
  }
}

/** Yozishmaga ketadigan maʼlumot; `null` — bu xabar inbox uchun emas. */
/** Shaxsiy chatdagi buyruq boʻlmagan xabar. */
function plainMessage(ctx: Context): { m: Message; fromId: number } | null {
  const m = ctx.message;
  if (!m || !ctx.from || ctx.chat?.type !== 'private') return null;
  return m.text?.startsWith('/') ? null : { m, fromId: ctx.from.id };
}

function inboxInput(ctx: Context) {
  const p = plainMessage(ctx);
  if (!p) return null;
  const { m } = p;
  const media = mediaOf(m);
  const unsupported = isUnsupported(m);
  if (!m.text && !media && !unsupported) return null;
  return {
    telegramId: p.fromId,
    messageId: m.message_id,
    text: m.text ?? m.caption ?? null,
    media,
    replyTo: m.reply_to_message?.message_id ?? null,
    unsupported,
  };
}

/**
 * ADR 0012: boshqa ishlovchilar olmagan har xabar — API'ga. Ota-ona/oʻquvchi yozgani yozishmaga
 * tushadi; xodimning kartaga Reply'i — javob. `skip` — keyingi (eski) ishlovchi javob beradi.
 * Bot DB'ga tegmaydi (03 §2); javob faqat shu update kontekstida (`ctx.reply`).
 */
export function registerInbox(bot: Bot, api: InternalApi): void {
  bot.on('message', async (ctx, next) => {
    const input = inboxInput(ctx);
    if (!input) return next();
    const r = await api.chatInbox(input);
    if (r.status === 'skip') return next();
    const answer = answerOf(r);
    if (answer) await ctx.reply(answer, { reply_parameters: { message_id: input.messageId } });
  });
}
