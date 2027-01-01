import { Inject, Injectable } from '@nestjs/common';
import type {
  AnnouncementFileType,
  AnnouncementStatus,
  AnnouncementTargetType,
} from '@lg/contracts';
import {
  announcementRecipients,
  announcements,
  type Database,
  type Transaction,
  users,
} from '@lg/db';
import { and, asc, desc, eq, gte, inArray, isNull, notInArray, lte, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';

export type { AudienceRecipient } from './announcement-audience.repository.js';

export interface CreateAnnouncementInput {
  branchId: string;
  authorId: string;
  title: string;
  body: string;
  targetType: AnnouncementTargetType;
  targetId?: string | null;
  fileId?: string | null;
  fileType?: AnnouncementFileType | null;
  status: AnnouncementStatus;
  totalRecipients: number;
  sentAt: Date | null;
  scheduledAt?: Date | null;
  filters?: Record<string, unknown> | null;
}

@Injectable()
export class AnnouncementsRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** Yangi e'lon yaratish */
  async createAnnouncement(tx: Transaction, data: CreateAnnouncementInput) {
    const [row] = await tx
      .insert(announcements)
      .values({
        branchId: data.branchId,
        authorId: data.authorId,
        title: data.title,
        body: data.body,
        targetType: data.targetType,
        targetId: data.targetId ?? null,
        fileId: data.fileId ?? null,
        fileType: data.fileType ?? null,
        status: data.status,
        totalRecipients: data.totalRecipients,
        sentAt: data.sentAt,
        scheduledAt: data.scheduledAt ?? null,
        filters: data.filters ?? null,
        createdAt: this.clock.now(),
      })
      .returning();
    if (!row) throw new Error('Announcement not created');
    return row;
  }

  /** ID bo'yicha e'lonni topish */
  async findById(id: string) {
    const [row] = await this.db
      .select({
        announcement: announcements,
        authorName: users.fullName,
      })
      .from(announcements)
      .innerJoin(users, eq(users.id, announcements.authorId))
      .where(eq(announcements.id, id));
    return row ?? null;
  }

  /** E'lonlar ro'yxati */
  async listAnnouncements(params: {
    branchId: string;
    targetType?: AnnouncementTargetType;
    status?: AnnouncementStatus;
    authorId?: string;
    limit: number;
    offset: number;
  }) {
    const conditions = [eq(announcements.branchId, params.branchId)];
    if (params.targetType) conditions.push(eq(announcements.targetType, params.targetType));
    if (params.status) conditions.push(eq(announcements.status, params.status));
    if (params.authorId) conditions.push(eq(announcements.authorId, params.authorId));

    const rows = await this.db
      .select({
        announcement: announcements,
        authorName: users.fullName,
      })
      .from(announcements)
      .innerJoin(users, eq(users.id, announcements.authorId))
      .where(and(...conditions))
      .orderBy(desc(announcements.createdAt))
      .limit(params.limit)
      .offset(params.offset);

    return rows;
  }

  /** Qabul qiluvchilar ro'yxatini kiritish */
  async insertRecipients(
    tx: Transaction,
    items: Array<{
      announcementId: string;
      userId: string;
      recipientName: string;
      recipientPhone: string | null;
      status: 'queued' | 'sent' | 'failed' | 'blocked';
      failedReason?: string | null;
    }>,
  ) {
    if (items.length === 0) return [];
    return tx.insert(announcementRecipients).values(items).returning();
  }

  /**
   * Rejalashtirilgan e'lon yuborilayotganda ro'yxat yangilanadi: hali yuborilmaganlardan `keep`da
   * yo'qlari olinadi, yangi qo'shilganlar yoziladi. Yuborilgani (`notification_id`) tegilmaydi.
   */
  async syncRecipients(
    announcementId: string,
    keep: readonly string[],
    now: { userId: string; recipientName: string; recipientPhone: string | null }[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const own = eq(announcementRecipients.announcementId, announcementId);
      await tx
        .delete(announcementRecipients)
        .where(
          and(
            own,
            isNull(announcementRecipients.notificationId),
            inArray(announcementRecipients.status, ['queued', 'blocked']),
            keep.length > 0 ? notInArray(announcementRecipients.userId, [...keep]) : undefined,
          ),
        );
      if (now.length > 0)
        await tx
          .insert(announcementRecipients)
          .values(now.map((r) => ({ ...r, announcementId, status: 'queued' as const })))
          .onConflictDoNothing();
      const total = tx
        .select({ n: sql<number>`count(*)::int` })
        .from(announcementRecipients)
        .where(own);
      await tx
        .update(announcements)
        .set({ totalRecipients: sql`(${total})` })
        .where(eq(announcements.id, announcementId));
    });
  }

  /** Hamma qabul qiluvchi navbatga qo'yildi. */
  async markCompleted(id: string, at: Date) {
    await this.db
      .update(announcements)
      .set({ status: 'completed', sentAt: at, updatedAt: at })
      .where(eq(announcements.id, id));
  }

  /** Ikki marta bosish: shu muallifning `since`dan keyingi aynan shu e'loni (muallif qulflanadi). */
  async findDuplicate(
    tx: Transaction,
    data: Pick<CreateAnnouncementInput, 'authorId' | 'title' | 'body' | 'targetType' | 'targetId'>,
    since: Date,
  ): Promise<string | null> {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${data.authorId}))`);
    const [row] = await tx
      .select({ id: announcements.id })
      .from(announcements)
      .where(
        and(
          eq(announcements.authorId, data.authorId),
          eq(announcements.title, data.title),
          eq(announcements.body, data.body),
          eq(announcements.targetType, data.targetType),
          data.targetId
            ? eq(announcements.targetId, data.targetId)
            : isNull(announcements.targetId),
          gte(announcements.createdAt, since),
        ),
      );
    return row?.id ?? null;
  }

  /** Qabul qiluvchini notificationId va holati bilan yangilash */
  async updateRecipientDelivery(
    announcementId: string,
    userId: string,
    data: {
      notificationId?: string | null;
      status: 'queued' | 'sent' | 'failed' | 'blocked';
      sentAt?: Date | null;
      failedReason?: string | null;
    },
  ) {
    await this.db
      .update(announcementRecipients)
      .set({
        ...data,
        updatedAt: this.clock.now(),
      })
      .where(
        and(
          eq(announcementRecipients.announcementId, announcementId),
          eq(announcementRecipients.userId, userId),
        ),
      );
  }

  /** Qabul qiluvchilar (bir yoki bir nechta e'lon uchun). */
  async findRecipients(...announcementIds: string[]) {
    if (announcementIds.length === 0) return [];
    return this.db
      .select()
      .from(announcementRecipients)
      .where(inArray(announcementRecipients.announcementId, announcementIds))
      .orderBy(asc(announcementRecipients.recipientName));
  }

  /** Vaqti kelgan rejalashtirilgan e'lonlar: `processing` ga o'tkaziladi (bir marta — atomik). */
  async claimDue(tx: Transaction, now: Date): Promise<string[]> {
    const rows = await tx
      .update(announcements)
      .set({ status: 'processing', updatedAt: now })
      .where(and(eq(announcements.status, 'scheduled'), lte(announcements.scheduledAt, now)))
      .returning({ id: announcements.id });
    return rows.map((r) => r.id);
  }

  /** Rejalashtirilgan e'lonni bekor qilish (faqat hali ketmaganini). */
  async cancelScheduled(id: string, now: Date): Promise<boolean> {
    const rows = await this.db
      .update(announcements)
      .set({ status: 'cancelled', updatedAt: now })
      .where(and(eq(announcements.id, id), eq(announcements.status, 'scheduled')))
      .returning({ id: announcements.id });
    return rows.length > 0;
  }
}
