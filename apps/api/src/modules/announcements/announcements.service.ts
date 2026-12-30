import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AnnouncementItem,
  type AnnouncementListQuery,
  type AnnouncementPreviewQuery,
  type AnnouncementPreviewResponse,
  type AnnouncementRecipientItem,
  type AnnouncementStats,
  type CreateAnnouncementRequest,
  BOT_BLOCKED_REASON,
  DEFAULT_BRANCH_ID,
  PDF_MIME,
} from '@lg/contracts';
import type { AnnouncementRecipientRow, AnnouncementRow, Database } from '@lg/db';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { NotificationsService } from '../notifications/index.js';
import { OutboxService } from '../outbox/index.js';
import { AnnouncementAudienceService } from './announcement-audience.service.js';
import {
  type AnnouncementsRepository,
  AnnouncementsRepository as RepoToken,
} from './announcements.repository.js';
import { afterQuietHours, type Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';

/** Shu vaqt ichida takrorlangan aynan bir xil e'lon — ikki marta bosish (yangi e'lon emas). */
const DUPLICATE_WINDOW_MS = 2 * 60_000;

const countOf = (rows: AnnouncementRecipientRow[], s: AnnouncementRecipientRow['status']) =>
  rows.filter((r) => r.status === s).length;

/** Sokin soatga tushgan eʼlon yetib boradigan vaqt (08:00); oʻtib ketgan yoki kunduzgi — `null`. */
const morningOf = (from: Date, now: Date): string | null => {
  const at = afterQuietHours(from);
  return at > from && at > now ? at.toISOString() : null;
};

const toItem = (
  now: Date,
  a: AnnouncementRow,
  authorName: string,
  recipients: AnnouncementRecipientRow[],
): AnnouncementItem => ({
  deliverAt: a.status === 'cancelled' ? null : morningOf(a.scheduledAt ?? a.createdAt, now),
  id: a.id,
  branchId: a.branchId,
  authorId: a.authorId,
  authorName,
  title: a.title,
  body: a.body,
  targetType: a.targetType,
  targetId: a.targetId,
  fileId: a.fileId,
  fileType: a.fileType,
  status: a.status,
  totalRecipients: a.totalRecipients,
  sentCount: countOf(recipients, 'sent'),
  failedCount: countOf(recipients, 'failed'),
  blockedCount: countOf(recipients, 'blocked'),
  sentAt: a.sentAt ? a.sentAt.toISOString() : null,
  scheduledAt: a.scheduledAt ? a.scheduledAt.toISOString() : null,
  createdAt: a.createdAt.toISOString(),
});

/** Q-63: ota-ona telefoni — faqat Director va Admin. */
const seesPhone = (u: RequestUser) => u.role === 'director' || u.role === 'admin';

@Injectable()
export class AnnouncementsService {
  constructor(
    @Inject(RepoToken) private readonly repo: AnnouncementsRepository,
    @Inject(NotificationsService) private readonly notificationsService: NotificationsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(AnnouncementAudienceService) private readonly audience: AnnouncementAudienceService,
    @Inject(FilesService) private readonly files: FilesService,
  ) {}

  /** E'lon oldidan auditoriya qamrovini ko'rish (Preview) */
  async preview(
    actor: RequestUser,
    query: AnnouncementPreviewQuery,
  ): Promise<AnnouncementPreviewResponse> {
    const spec = { ...query, groupIds: query.groupIds ?? [] };
    await this.audience.assertScope(actor, spec);
    const { recipients, blocked } = await this.audience.resolve(spec);
    return {
      targetType: query.targetType,
      targetId: query.targetId ?? null,
      recipientCount: recipients.length,
      blockedCount: blocked.size,
      deliverAt: morningOf(this.clock.now(), this.clock.now()),
      sampleRecipients: recipients.slice(0, 5).map((r) => ({
        userId: r.userId,
        guardianName: r.guardianName,
        phone: seesPhone(actor) ? r.phone : null,
        studentNames: r.studentNames,
      })),
    };
  }

  /** Faqat muallif yuklagan `announcement` fayli biriktiriladi. */
  private async fileTypeOf(actor: RequestUser, fileId: string | null | undefined) {
    if (!fileId) return null;
    const own = await this.files.ownership(fileId);
    if (own?.purpose !== 'announcement' || own.uploadedBy !== actor.id)
      throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', { field: 'fileId' });
    return own.mime === PDF_MIME ? ('document' as const) : ('image' as const);
  }

  /**
   * E'lon, qabul qiluvchilar va `AnnouncementCreated` — bitta tranzaksiya; yuborish worker'da
   * (`AnnouncementDispatcher`): jarayon yarmida to'xtasa ham davom etadi, takror yuborilmaydi.
   */
  async createAndSend(
    actor: RequestUser,
    dto: CreateAnnouncementRequest,
  ): Promise<AnnouncementItem> {
    const spec = { ...dto, groupIds: dto.groupIds ?? [] };
    await this.audience.assertScope(actor, spec);
    const fileType = await this.fileTypeOf(actor, dto.fileId);
    const { recipients, blocked } = await this.audience.resolve(spec);
    const now = this.clock.now();
    const at = dto.scheduledAt ? new Date(dto.scheduledAt) : null;
    if (at && at.getTime() <= now.getTime()) throw this.invalid('scheduledAt');
    const reachable = recipients.filter((r) => !blocked.has(r.userId));
    const key = { ...dto, authorId: actor.id };
    const id = await this.db.transaction(async (tx) => {
      const sameId = await this.repo.findDuplicate(
        tx,
        key,
        new Date(now.getTime() - DUPLICATE_WINDOW_MS),
      );
      if (sameId) return sameId;
      const ann = await this.repo.createAnnouncement(tx, {
        branchId: DEFAULT_BRANCH_ID,
        authorId: actor.id,
        title: dto.title,
        body: dto.body,
        targetType: dto.targetType,
        targetId: dto.targetId,
        fileId: dto.fileId,
        fileType,
        status: at ? 'scheduled' : reachable.length > 0 ? 'processing' : 'completed',
        totalRecipients: recipients.length,
        sentAt: at || reachable.length > 0 ? null : now,
        scheduledAt: at,
        filters: {
          recipients: dto.recipients,
          groupIds: dto.groupIds ?? [],
          place: dto.place ?? null,
          subject: dto.subject ?? null,
        },
      });
      await this.repo.insertRecipients(
        tx,
        recipients.map((a) => ({
          announcementId: ann.id,
          userId: a.userId,
          recipientName: a.guardianName,
          recipientPhone: a.phone,
          status: blocked.has(a.userId) ? ('blocked' as const) : ('queued' as const),
          failedReason: blocked.has(a.userId) ? BOT_BLOCKED_REASON : null,
        })),
      );
      if (!at && reachable.length > 0)
        await this.outbox.publish('AnnouncementCreated', { announcementId: ann.id }, tx);
      return ann.id;
    });
    return this.getById(actor, id);
  }

  /** Cron (har daqiqa): vaqti kelgan rejalashtirilgan e'lonlar yuboriladi (bir marta, atomik). */
  async dispatchDue(): Promise<number> {
    return this.db.transaction(async (tx) => {
      const ids = await this.repo.claimDue(tx, this.clock.now());
      for (const id of ids)
        await this.outbox.publish('AnnouncementCreated', { announcementId: id }, tx);
      return ids.length;
    });
  }

  private invalid(field: string): AppException {
    return new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', { field });
  }

  /** Rejalashtirilgan e'lonni (hali ketmagan bo'lsa) bekor qilish; muallif yoki direktor/admin. */
  async cancelScheduled(actor: RequestUser, id: string): Promise<AnnouncementItem> {
    await this.getById(actor, id);
    if (!(await this.repo.cancelScheduled(id, this.clock.now())))
      throw new AppException(HttpStatus.CONFLICT, 'NOT_RETRYABLE');
    return this.getById(actor, id);
  }

  /** ID bo'yicha e'lonni olish */
  async getById(actor: RequestUser, id: string): Promise<AnnouncementItem> {
    const row = await this.repo.findById(id);
    if (!row) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    }
    if (actor.role === 'teacher' && row.announcement.authorId !== actor.id) {
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    }
    const recipients = await this.liveRecipients(id);
    return toItem(this.clock.now(), row.announcement, row.authorName, recipients);
  }

  /** E'lonlar ro'yxati */
  async list(
    actor: RequestUser,
    query: AnnouncementListQuery,
  ): Promise<{ items: AnnouncementItem[] }> {
    if (actor.role === 'guardian') {
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    }
    const rows = await this.repo.listAnnouncements({
      branchId: DEFAULT_BRANCH_ID,
      targetType: query.targetType,
      status: query.status,
      // Ustoz — faqat o'ziniki (sahifalashdan oldin, aks holda sahifa bo'sh chiqardi).
      authorId: actor.role === 'teacher' ? actor.id : undefined,
      limit: query.limit,
      offset: query.offset,
    });

    const recipients = await this.liveRecipients(...rows.map((r) => r.announcement.id));
    const of = (id: string) => recipients.filter((r) => r.announcementId === id);
    return {
      items: rows.map((r) =>
        toItem(this.clock.now(), r.announcement, r.authorName, of(r.announcement.id)),
      ),
    };
  }

  /** Haqiqiy holat: navbatga qo'yilgandan keyin yetgan, bloklangan yoki yiqilgan bo'lishi mumkin. */
  private async liveRecipients(...ids: string[]): Promise<AnnouncementRecipientRow[]> {
    const stored = await this.repo.findRecipients(...ids);
    const live = await this.notificationsService.deliveryOf(
      stored.flatMap((r) => (r.notificationId ? [r.notificationId] : [])),
    );
    return stored.map((r) => {
      const d = r.notificationId ? live.get(r.notificationId) : undefined;
      return d
        ? { ...r, status: d.status, failedReason: d.failedReason, sentAt: d.sentAt ?? r.sentAt }
        : r;
    });
  }

  /** E'lon yetkazilish statistikasi (FR-RPT-5) */
  async getStats(actor: RequestUser, id: string): Promise<AnnouncementStats> {
    const ann = await this.getById(actor, id);
    const recipients = await this.liveRecipients(id);

    const recipientItems: AnnouncementRecipientItem[] = recipients.map((r) => ({
      id: r.id,
      userId: r.userId,
      recipientName: r.recipientName,
      recipientPhone: seesPhone(actor) ? r.recipientPhone : null,
      channel: r.channel,
      status: r.status,
      sentAt: r.sentAt ? r.sentAt.toISOString() : null,
      failedReason: r.failedReason,
    }));

    return {
      id: ann.id,
      title: ann.title,
      status: ann.status,
      totalRecipients: ann.totalRecipients,
      queuedCount: countOf(recipients, 'queued'),
      sentCount: ann.sentCount,
      failedCount: ann.failedCount,
      blockedCount: ann.blockedCount,
      scheduledAt: ann.scheduledAt,
      deliverAt: ann.deliverAt,
      recipients: recipientItems,
    };
  }
}
