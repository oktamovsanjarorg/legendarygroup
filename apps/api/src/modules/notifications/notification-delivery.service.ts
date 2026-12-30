import { HttpStatus, Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type Database, type NotificationRow, notifications, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { EventHandlers } from '../outbox/index.js';
import { SmsOutbox } from '../sms/index.js';
import { TelegramOutbox } from '../telegram/index.js';
import { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';

const RETRYABLE = new Set(['failed', 'blocked']);

/**
 * Yetkazish holati (T-109, W-22): Telegram natijasi → bildirishnoma holati.
 * - `TelegramChatBlocked` (403) → shu chatdagi navbatdagi/yiqilgan xabarlar `blocked`;
 * - `TelegramSendFailed` (urinishlar tugadi) → `failed`;
 * - qayta yuborish — faqat `failed`/`blocked`, foydalanuvchining joriy Telegram'iga (T-314: Telegram
 *   hali yo'q va xabar SMS bo'lgan bo'lsa — yana SMS).
 */
@Injectable()
export class NotificationDeliveryService implements OnModuleInit {
  constructor(
    @Inject(NotificationsRepository) private readonly repo: NotificationsRepository,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(SmsOutbox) private readonly sms: SmsOutbox,
    @Inject(TelegramOutbox) private readonly telegramOutbox: TelegramOutbox,
  ) {}

  /**
   * Hali yetib bormagan xabarni bekor qiladi: navbatdan olinadi va yozuvi oʻchiriladi (W-22 dan
   * qoʻlda qayta yuborilib ketmasin). `false` — ketib boʻlgan (yoki ketyapti).
   */
  async withdraw(row: NotificationRow): Promise<boolean> {
    if (row.status === 'sent') return false;
    const queue = row.dedupeKey ? await this.telegramOutbox.cancel(row.dedupeKey) : 'unknown';
    // `blocked`/`failed` — odam olmagan; `queued` — navbat hal qiladi.
    if (row.status === 'queued' && queue === 'sent') return false;
    await this.repo.remove(row.id);
    return true;
  }

  onModuleInit(): void {
    this.events.on('TelegramChatBlocked', 'notifications.mark-blocked', async (e, tx) => {
      await this.repo.markChatBlocked(e.payload.chatId, 'TelegramChatBlocked', tx);
    });
    this.events.on('TelegramSendFailed', 'notifications.mark-failed', async (e, tx) => {
      await tx
        .update(notifications)
        .set({ status: 'failed', failedReason: e.payload.error })
        .where(eq(notifications.id, e.payload.notificationId));
    });
  }

  async retry(id: string): Promise<void> {
    const notif = await this.repo.findById(id);
    if (!notif) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    if (!RETRYABLE.has(notif.status)) throw new AppException(HttpStatus.CONFLICT, 'NOT_RETRYABLE');
    const [user] = await this.db
      .select({ telegramId: users.telegramId })
      .from(users)
      .where(eq(users.id, notif.userId));
    // T-314: Telegram hali yo'q, lekin SMS yoqilgan — SMS'ni qayta yuborish (o'sha raqamga).
    if (!user?.telegramId && notif.channel === 'sms' && this.sms.enabled()) {
      const claimed = await this.repo.claimForRetry(id, notif.recipient, 'sms');
      if (!claimed) throw new AppException(HttpStatus.CONFLICT, 'NOT_RETRYABLE');
      await this.notifications.enqueueSms(claimed);
      return;
    }
    // Telefon raqami chat_id emas: Telegram bog'lanmaguncha qayta yuborish ma'nosiz.
    if (!user?.telegramId) throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
    const chatId = user.telegramId.toString();
    const claimed = await this.repo.claimForRetry(id, chatId);
    if (!claimed) throw new AppException(HttpStatus.CONFLICT, 'NOT_RETRYABLE');
    await this.notifications.enqueue(claimed, chatId);
  }
}
