import { Inject, Injectable } from '@nestjs/common';
import { renderNotificationTemplate, telegramMessage } from '@lg/domain';
import { TelegramOutbox } from '../telegram/index.js';
import { NotificationsRepository } from './notifications.repository.js';
import { type NotifyParams, NotificationsService } from './notifications.service.js';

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
}
