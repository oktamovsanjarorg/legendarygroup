import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  DEFAULT_BRANCH_ID,
  type NoticeAudience,
  type NoticeFollower,
  type NoticeType,
  SMS_NOTIFICATION_TYPES,
  type NotificationStatus,
  type NotificationType,
  type UndeliveredNotificationItem,
} from '@lg/contracts';
import { type Database, type NotificationRow, users } from '@lg/db';
import { type Clock, noticeAllowed, renderNotificationTemplate, telegramMessage } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { type ManagerRole, StaffDirectoryService } from '../rbac/index.js';
import { SettingsService } from '../settings/index.js';
import { SmsOutbox, smsText } from '../sms/index.js';
import { TelegramOutbox } from '../telegram/index.js';
import { EnvService } from '../../config/env.service.js';
import { BotBlocksService } from '../bot-blocks/index.js';
import { isHushed, sendAtOf } from './night.js';
import { captionedFile, copyOf, isRich, type RichPayload } from './notification-parts.js';
import { NotificationsRepository } from './notifications.repository.js';
import { parseActions, primaryButton } from './notify-actions.js';

/** `failedReason`: foydalanuvchida Telegram yo'q. */
export const NO_TELEGRAM = 'NO_TELEGRAM';
/** `failedReason`: navbatga (Redis) qo'yib bo'lmadi — W-22 dan qayta yuboriladi. */
export const ENQUEUE_FAILED = 'ENQUEUE_FAILED';

type RuledType = NoticeType | NoticeFollower;

export type NotifyParams = {
  userId: string;
  payload: Record<string, unknown>;
  dedupeKey?: string;
  branchId?: string;
} & (
  | {
      type: RuledType;
      /** Kimga: markaz sozlamasi (T-568) shunga qarab tekshiriladi; `staff` — sozlamadan tashqari. */
      audience: NoticeAudience | 'staff';
    }
  | { type: Exclude<NotificationType, RuledType>; audience?: undefined }
);

export interface StaffTask {
  title: string;
  body: string;
  dedupeKey: string;
  /** «Ilovani ochish» shu ekranni ochadi (`startapp`, miniapp `deep-link.ts`); yoʻq — bosh sahifa. */
  appLink?: string;
  /** Standart — Admin va Director; pulli xulosa — faqat Director. */
  roles?: readonly ManagerRole[];
}

const SMS_TYPES: ReadonlySet<NotificationType> = new Set(SMS_NOTIFICATION_TYPES);

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(NotificationsRepository) private readonly repo: NotificationsRepository,
    @Inject(TelegramOutbox) private readonly telegramOutbox: TelegramOutbox,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(EnvService) private readonly env: EnvService,
    @Inject(SmsOutbox) private readonly sms: SmsOutbox,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(BotBlocksService) private readonly botBlocks: BotBlocksService,
  ) {}

  /**
   * Bildirishnoma yuborish (AC: T-109 notify API). Qaytaradi: bildirishnoma ID'si (BullMQ job
   * ID'si emas); turi sozlamada o'chirilgan (T-568) yoki dedupe — `null`.
   */
  async notify(params: NotifyParams): Promise<string | null> {
    if (await this.isMuted(params)) return null;

    const [user] = await this.db.select().from(users).where(eq(users.id, params.userId));
    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    }

    const recipient = user.telegramId ? user.telegramId.toString() : user.phone;
    const branchId = params.branchId ?? DEFAULT_BRANCH_ID;
    const at = sendAtOf(params.payload, this.clock.now());
    const payload = at ? { ...params.payload, sendAt: at.toISOString() } : params.payload;
    const rendered = renderNotificationTemplate(params.type, payload);
    // T-314: Telegram'i yo'q — SMS (kanal yoqilgan va tur ruxsat etilgan bo'lsa), aks holda avvalgidek.
    const viaSms = !user.telegramId && this.sms.enabled() && SMS_TYPES.has(params.type);

    const notif = await this.repo.createNotification({
      branchId,
      userId: params.userId,
      type: params.type,
      channel: viaSms ? 'sms' : 'telegram',
      recipient,
      title: rendered.title,
      body: rendered.body,
      payload,
      status: 'queued',
      dedupeKey: params.dedupeKey,
    });

    if (!notif) return this.resume(params.dedupeKey);

    if (user.telegramId) {
      await this.enqueue(notif, recipient, params.dedupeKey);
      return notif.id;
    }
    if (viaSms) {
      await this.enqueueSms(notif, params.dedupeKey);
      return notif.id;
    }

    // Telegram bog'lanmagan — yuborib bo'lmaydi: W-22 da ko'rinadi, bog'langach qayta yuboriladi.
    await this.repo.updateStatus(notif.id, 'failed', { failedReason: NO_TELEGRAM });
    return notif.id;
  }

  /**
   * Takror kalit: odatda xabar ketgan (`null`). Navbat (Redis) uzilgan paytda yozilgani esa hech
   * qachon ketmagan — hodisa qayta ishlanganda oʻsha yozuv navbatga qoʻyiladi, xabar yoʻqolmaydi.
   */
  private async resume(dedupeKey: string | undefined): Promise<string | null> {
    if (!dedupeKey) return null;
    const row = await this.repo.reclaim(dedupeKey, ENQUEUE_FAILED);
    if (!row) return null;
    if (row.channel === 'sms') await this.enqueueSms(row, dedupeKey);
    else await this.enqueue(row, row.recipient, dedupeKey);
    return row.id;
  }

  /**
   * Har xabar ostida — Mini App (Q-99: hamma ish ilova ichida, tashqi sayt yo'q). `actions` —
   * botdagi qaror tugmalari (T-229: ustoz kartasi), ilova tugmasidan yuqorida. T-262: ilova tugmasi
   * turga qarab ish tugmasi («Natijani koʻrish», «Toʻlash» …) va kerakli ekranga deep link.
   * `appButton: false` — faqat javob tugmalari («Nega kelmadi?», BR-31a).
   */
  withAppButton<T extends object>(
    message: T,
    payload: Record<string, unknown> = {},
    type?: NotificationType,
  ): T & { reply_markup?: { inline_keyboard: unknown[][] } } {
    const button = primaryButton(this.env.get('TELEGRAM_MINIAPP_URL'), type, payload);
    const rows = parseActions(payload['actions']).map((row) =>
      row.map((b) => ({ text: b.text, callback_data: b.data })),
    );
    // Chek xabari: ilova tugmasi oʻrniga tekshirish havolasi (yoki tugmasiz).
    if (payload['plain'] === true) {
      const link = payload['urlButton'];
      return link ? { ...message, reply_markup: { inline_keyboard: [[link]] } } : { ...message };
    }
    const app = payload['appButton'] === false && rows.length > 0 ? [] : [[button]];
    return { ...message, reply_markup: { inline_keyboard: [...rows, ...app] } };
  }

  /**
   * Navbatga qo'yish: matn va (bo'lsa) fayl alohida xabar — caption 1024 belgi bilan cheklangan.
   * Navbat ishlamasa — `failed`: aks holda `queued` qator dedupe tufayli hech qachon yuborilmasdi.
   */
  async enqueue(notif: NotificationRow, chatId: string, dedupeKey?: string): Promise<void> {
    const payload = notif.payload;
    const rendered = renderNotificationTemplate(notif.type, payload);
    const base = {
      chatId,
      notificationId: notif.id,
      ...(isHushed(payload) ? { silentAtNight: true } : {}),
    };
    try {
      const delayMs = await this.delayOf(notif);
      const opts = (key: string | undefined) => ({ dedupeKey: key, delayMs });
      if (isRich(payload)) {
        await this.enqueueRich(
          { base, type: notif.type },
          payload,
          telegramMessage(rendered),
          opts(dedupeKey),
        );
        return;
      }
      const captioned = captionedFile(payload);
      if (captioned) {
        await this.telegramOutbox.enqueue({ ...base, ...captioned }, opts(dedupeKey));
        return;
      }
      await this.telegramOutbox.enqueue(
        {
          ...base,
          method: 'sendMessage',
          payload: this.withAppButton(telegramMessage(rendered), payload, notif.type),
        },
        opts(dedupeKey),
      );
      const copy = copyOf(payload);
      if (copy)
        await this.telegramOutbox.enqueue(
          { ...base, method: 'copyMessage', payload: copy },
          opts(dedupeKey && `${dedupeKey}-copy`),
        );
      if (typeof payload.fileId === 'string')
        await this.telegramOutbox.enqueue(
          {
            ...base,
            method: payload.fileType === 'image' ? 'sendPhoto' : 'sendDocument',
            payload: {},
            file: { id: payload.fileId, name: String(payload.fileName ?? 'fayl') },
          },
          opts(dedupeKey && `${dedupeKey}-file`),
        );
    } catch (err) {
      await this.repo.updateStatus(notif.id, 'failed', { failedReason: ENQUEUE_FAILED });
      throw err;
    }
  }

  /** T-314: SMS navbatiga; navbat ishlamasa — `failed` (Telegram'dagidek, W-22 dan qayta yuboriladi). */
  async enqueueSms(notif: NotificationRow, dedupeKey?: string): Promise<void> {
    const text = smsText({ title: notif.title ?? '', body: notif.body });
    try {
      await this.sms.enqueue({ notificationId: notif.id, phone: notif.recipient, text }, dedupeKey);
    } catch (err) {
      await this.repo.updateStatus(notif.id, 'failed', { failedReason: ENQUEUE_FAILED });
      throw err;
    }
  }

  /**
   * T-213 (ADR 0011): bitta Rich Message — xabar ichida fayl kartochkalari. Fayllar
   * `attach://f<i>` bilan; rad etilsa worker oddiy matn + hujjatlarga o'tadi (`fallback`).
   */
  private async enqueueRich(
    job: {
      base: { chatId: string; notificationId: string; silentAtNight?: boolean };
      type: NotificationType;
    },
    payload: RichPayload,
    text: Record<string, unknown>,
    opts: { dedupeKey: string | undefined; delayMs: number },
  ): Promise<void> {
    const { base, type } = job;
    const files = payload.files.map((f, i) => ({
      id: f.fileId,
      name: f.fileName,
      attach: `f${i}`,
    }));
    await this.telegramOutbox.enqueue(
      {
        ...base,
        method: 'sendRichMessage',
        payload: this.withAppButton({ rich_message: payload.rich }, { ...payload }, type),
        files,
        fallback: this.withAppButton(text, { ...payload }, type),
      },
      opts,
    );
  }

  /** Kutish (ms). Qayta yuborishda ham hisoblanadi; `sendAt` yangilanadi — tozalovchi tegmasin. */
  private async delayOf(notif: NotificationRow): Promise<number> {
    const now = this.clock.now();
    const at = sendAtOf(notif.payload, now);
    if (!at) return 0;
    if (notif.payload.sendAt !== at.toISOString())
      await this.repo.setSendAt(notif.id, at.toISOString());
    return at.getTime() - now.getTime();
  }

  /** Botda hali hisobi yoʻq odamga (rad etilgan soʻrov) — kalit boʻyicha bir marta. */
  async toUnregistered(chatId: bigint, text: string, dedupeKey: string): Promise<void> {
    await this.telegramOutbox.enqueue(
      { method: 'sendMessage', chatId: chatId.toString(), payload: { text } },
      { dedupeKey },
    );
  }

  /** Telegram qabul qildi (worker). */
  async markSent(id: string, telegramMessageId?: bigint): Promise<void> {
    await this.repo.markSent(id, this.clock.now(), telegramMessageId);
    // T-523: xabar yetdi — «botni bloklagan» belgisi (agar bor edi) olinadi.
    await this.botBlocks.delivered(id);
  }

  /**
   * Q-99: yangi ish haqida botga ulangan faol Admin/Director'larga. `dedupeKey` — hodisa ID'si
   * (event qayta yetkazilsa ham har xodimga bir marta).
   */
  /** Fayl so'ragan foydalanuvchi botga ulanganmi (ulanmagan — `notify` faqat `failed` yozadi). */
  async hasTelegram(userId: string): Promise<boolean> {
    const [user] = await this.db
      .select({ telegramId: users.telegramId })
      .from(users)
      .where(eq(users.id, userId));
    return Boolean(user?.telegramId);
  }

  async notifyStaff(task: StaffTask): Promise<number> {
    let queued = 0;
    for (const userId of await this.staff.linkedManagerIds(task.roles)) {
      const id = await this.notify({
        userId,
        type: 'staff_task',
        dedupeKey: `${task.dedupeKey}-${userId}`,
        payload: {
          title: task.title,
          body: task.body,
          ...(task.appLink ? { appLink: task.appLink } : {}),
        },
      });
      if (id) queued++;
    }
    return queued;
  }

  /** T-568: markaz sozlamasida shu tur shu odamga yoqilganmi; xodimga — doim. */
  async isAllowed(audience: NoticeAudience, type: NoticeType | NoticeFollower): Promise<boolean> {
    return noticeAllowed((await this.settings.getSettings()).notices, audience, type);
  }

  private async isMuted(p: NotifyParams): Promise<boolean> {
    return p.audience !== undefined && p.audience !== 'staff'
      ? !(await this.isAllowed(p.audience, p.type))
      : false;
  }

  /** Admin uchun "yetib bormagan xabarlar" ro'yxati */
  async getUndelivered(
    branchId: string,
    status?: 'failed' | 'blocked',
  ): Promise<UndeliveredNotificationItem[]> {
    const rows = await this.repo.getUndelivered(branchId, status);
    const people = await this.botBlocks.describe([...new Set(rows.map((r) => r.userId))]);
    return rows.map((r) => ({
      person: people.get(r.userId) ?? null,
      id: r.id,
      userId: r.userId,
      userName: r.userName,
      recipient: r.recipient,
      phone: r.phone,
      retryable: r.telegramId !== null,
      body: r.body,
      type: r.type as NotificationType,
      status: r.status as 'failed' | 'blocked',
      failedReason: r.failedReason,
      attempts: r.attempts,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  /** Shu kalit bilan yozilgan xabar (yuborilgan-yuborilmagani `deliveryOf`da). */
  async idByKey(dedupeKey: string): Promise<string | null> {
    return (await this.repo.findByDedupeKey(dedupeKey))?.id ?? null;
  }

  /** Yetkazish holati (e'lon statistikasi uchun — boshqa modul jadvalga to'g'ridan-to'g'ri kirmaydi). */
  async deliveryOf(
    ids: string[],
  ): Promise<
    Map<string, { status: NotificationStatus; failedReason: string | null; sentAt: Date | null }>
  > {
    const rows = await this.repo.findStatuses(ids);
    return new Map(
      rows.map((r) => [r.id, { status: r.status, failedReason: r.failedReason, sentAt: r.sentAt }]),
    );
  }
}
