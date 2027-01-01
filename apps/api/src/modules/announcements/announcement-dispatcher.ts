import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { BOT_BLOCKED_REASON, type NoticeAudience } from '@lg/contracts';
import type { AnnouncementRecipientRow, AnnouncementRow } from '@lg/db';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { BotBlocksService } from '../bot-blocks/index.js';
import { NotificationsService } from '../notifications/index.js';
import { EventHandlers } from '../outbox/index.js';
import { AnnouncementAudienceService, type AudienceSpec } from './announcement-audience.service.js';
import { AnnouncementsRepository } from './announcements.repository.js';

/** `failedReason`: markaz sozlamasida bu tomonga e'lon o'chirilgan (T-568). */
export const OPTED_OUT = 'OPTED_OUT';

/** E'lon yozuvidan auditoriya tavsifi (yaratishda `filters`ga saqlangan). */
function specOf(a: AnnouncementRow): AudienceSpec {
  const f = (a.filters ?? {}) as Partial<AudienceSpec>;
  return {
    targetType: a.targetType,
    targetId: a.targetId,
    recipients: f.recipients ?? 'guardians',
    groupIds: f.groupIds ?? [],
    place: f.place ?? null,
    subject: f.subject ?? null,
  };
}

/**
 * E'lon yuborish (T-139, FR-RPT-5/6): har qabul qiluvchi uchun bitta bildirishnoma (dedupe —
 * e'lon+foydalanuvchi). Qayta yetkazilsa — faqat qolganlar yuboriladi.
 */
@Injectable()
export class AnnouncementDispatcher implements OnModuleInit {
  constructor(
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(AnnouncementsRepository) private readonly repo: AnnouncementsRepository,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(BotBlocksService) private readonly botBlocks: BotBlocksService,
    @Inject(AnnouncementAudienceService) private readonly audience: AnnouncementAudienceService,
  ) {}

  onModuleInit(): void {
    this.events.on('AnnouncementCreated', 'announcements.dispatch', async ({ payload }) =>
      this.dispatch(payload.announcementId),
    );
  }

  private async dispatch(id: string): Promise<void> {
    const row = await this.repo.findById(id);
    if (!row) return;
    const spec = specOf(row.announcement);
    if (row.announcement.scheduledAt) await this.syncAudience(id, spec);
    const queued = (await this.repo.findRecipients(id)).filter(
      (r) => r.notificationId === null && r.status === 'queued',
    );
    // T-523: rejalashtirilgan vaqtgacha botni bloklaganlar — yuborilmaydi, «bloklagan» deb hisoblanadi.
    const userIds = queued.map((r) => r.userId);
    const sides = await this.audience.sidesOf(userIds, spec.recipients);
    const blocked = await this.botBlocks.blockedAmong(userIds);
    for (const r of queued) {
      if (blocked.has(r.userId))
        await this.repo.updateRecipientDelivery(id, r.userId, {
          status: 'blocked',
          failedReason: BOT_BLOCKED_REASON,
        });
      else await this.sendOne(row.announcement, r, sides.get(r.userId) ?? 'guardian');
    }
    await this.repo.markCompleted(id, this.clock.now());
  }

  /** Rejalashtirilgan e'lon: orada uzilgan/arxivlangan olmaydi, yangi qo'shilgan oladi. */
  private async syncAudience(id: string, spec: AudienceSpec): Promise<void> {
    const { now, keep } = await this.audience.refresh(spec);
    await this.repo.syncRecipients(
      id,
      keep,
      now.map((r) => ({
        userId: r.userId,
        recipientName: r.guardianName,
        recipientPhone: r.phone,
      })),
    );
  }

  private async sendOne(
    a: AnnouncementRow,
    r: AnnouncementRecipientRow,
    audience: NoticeAudience,
  ): Promise<void> {
    const dedupeKey = `announcement-${a.id}-${r.userId}`;
    const sent = await this.notifications.notify({
      userId: r.userId,
      type: 'announcement',
      audience,
      branchId: a.branchId,
      dedupeKey,
      payload: {
        night: 'defer',
        title: a.title,
        body: a.body,
        ...(a.fileId ? { fileId: a.fileId, fileType: a.fileType, fileName: a.title } : {}),
      },
    });
    // `null` — o'chirilgan yoki oldingi urinishda ketgan: ketgani bo'lsa, o'shaning holati olinadi
    const notificationId = sent ?? (await this.notifications.idByKey(dedupeKey));
    const d = notificationId
      ? (await this.notifications.deliveryOf([notificationId])).get(notificationId)
      : undefined;
    const failed = notificationId === null || d?.status === 'failed';
    await this.repo.updateRecipientDelivery(a.id, r.userId, {
      notificationId,
      // Haqiqiy holat (navbatda/yetdi/bloklandi) — bildirishnomaning o'zidan o'qiladi.
      status: failed ? 'failed' : 'queued',
      failedReason: failed ? (d?.failedReason ?? OPTED_OUT) : null,
    });
  }
}
