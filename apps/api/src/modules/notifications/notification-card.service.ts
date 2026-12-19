import { Inject, Injectable } from '@nestjs/common';
import { renderNotificationTemplate, telegramMessage } from '@lg/domain';
import { TelegramOutbox } from '../telegram/index.js';
import { NotificationsRepository } from './notifications.repository.js';
import { type NotifyParams, NotificationsService } from './notifications.service.js';

const escapeHtml = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Bitta hodisa — bitta karta. Hodisa oʻzgarsa (masalan, oʻquvchi raqamini qayta yozdi), yangi
 * xabar yuborilmaydi: bazadagi karta va Telegram'dagi xabar shu joyida tahrirlanadi.
 */
@Injectable()
export class NotificationCardService {
  constructor(
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(NotificationsRepository) private readonly repo: NotificationsRepository,
    @Inject(TelegramOutbox) private readonly telegramOutbox: TelegramOutbox,
  ) {}

  async upsert(params: NotifyParams & { dedupeKey: string }): Promise<void> {
    if (await this.notifications.notify(params)) return;
    const row = await this.repo.findByDedupeKey(params.dedupeKey);
    if (!row || row.userId !== params.userId || row.channel !== 'telegram') return;
    const rendered = renderNotificationTemplate(row.type, params.payload);
    const same =
      rendered.title === row.title &&
      rendered.body === row.body &&
      JSON.stringify(params.payload) === JSON.stringify(row.payload);
    if (same) return;
    await this.repo.updateContent(row.id, { ...rendered, payload: params.payload });
    // Hali yuborilmagan karta — navbatdagi eski matn bilan ketadi; tahrir faqat yuborilganga.
    if (row.telegramMessageId === null) return;
    const message = this.notifications.withAppButton(
      telegramMessage(rendered),
      params.payload,
      row.type,
    );
    await this.telegramOutbox.enqueue({
      chatId: row.recipient,
      method: 'editMessageText',
      payload: { ...message, message_id: Number(row.telegramMessageId) },
    });
  }

  /**
   * Karta hal qilindi: shu hodisaning hamma yuborilgan xabarlari (har xodimda) tahrirlanadi —
   * qaror tugmalari olib tashlanadi, pastiga natija qatori yoziladi, «Ilovani ochish» qoladi.
   * `exceptChatId` — qarorni bosgan xodim: uning xabarini bot oʻzi darhol tahrirlaydi.
   */
  async settle(prefix: string, line: string, exceptChatId?: string): Promise<void> {
    for (const row of await this.repo.findSentCardsByPrefix(prefix)) {
      if (row.telegramMessageId === null || row.recipient === exceptChatId) continue;
      const message = telegramMessage({ title: row.title ?? '', body: row.body });
      const text = `${message.text}\n\n${escapeHtml(line)}`;
      const markup = this.notifications.withAppButton(
        {},
        { ...row.payload, actions: [] },
        row.type,
      );
      await this.telegramOutbox.enqueue({
        chatId: row.recipient,
        method: 'editMessageText',
        payload: {
          text,
          parse_mode: 'HTML',
          reply_markup: markup.reply_markup,
          message_id: Number(row.telegramMessageId),
        },
      });
    }
  }
}
