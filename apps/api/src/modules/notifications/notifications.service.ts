import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  DEFAULT_BRANCH_ID,
  NOTIFICATION_TYPES,
  SMS_NOTIFICATION_TYPES,
  type NotificationPreference,
  type NotificationStatus,
  type NotificationType,
  type RoleCode,
  type UndeliveredNotificationItem,
} from '@lg/contracts';
import { type Database, type NotificationRow, users } from '@lg/db';
import {
  type Clock,
  isNotificationMandatory,
  NOTIFICATION_TITLES_UZ,
  renderNotificationTemplate,
  telegramMessage,
  validatePreferenceUpdate,
} from '@lg/domain';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { type ManagerRole, StaffDirectoryService } from '../rbac/index.js';
import { SmsOutbox, smsText } from '../sms/index.js';
import { TelegramOutbox } from '../telegram/index.js';
import { EnvService } from '../../config/env.service.js';
import { BotBlocksService } from '../bot-blocks/index.js';
import { NotificationsRepository } from './notifications.repository.js';
import { shownFor } from './preference-audience.js';
import { ChildNotificationSettingsService } from './child-settings.service.js';
import { parseActions, primaryButton } from './notify-actions.js';

/** `failedReason`: foydalanuvchida Telegram yo'q. */
export const NO_TELEGRAM = 'NO_TELEGRAM';
/** `failedReason`: navbatga (Redis) qo'yib bo'lmadi — W-22 dan qayta yuboriladi. */
export const ENQUEUE_FAILED = 'ENQUEUE_FAILED';

export interface NotifyParams {
  userId: string;
  type: NotificationType;
  payload: Record<string, unknown>;
  dedupeKey?: string;
  branchId?: string;
}

export interface StaffTask {
  title: string;
  body: string;
  dedupeKey: string;
  /** Standart — Admin va Director; pulli xulosa — faqat Director. */
  roles?: readonly ManagerRole[];
}

/** Rich Message bildirishnomasi: `rich` — `InputRichMessage`, fayllar `attach://f<i>` (T-213). */
interface RichPayload {
  rich: Record<string, unknown>;
  files: { fileId: string; fileName: string }[];
}

/** ADR 0012: `payload.copy` — Telegram'dagi asl xabar (rasm/ovoz) nusxasi kartadan keyin. */
function copyOf(p: Record<string, unknown>): { from_chat_id: string; message_id: number } | null {
  const c = p.copy as { fromChatId?: unknown; messageId?: unknown } | undefined;
  return c && typeof c.fromChatId === 'string' && typeof c.messageId === 'number'
    ? { from_chat_id: c.fromChatId, message_id: c.messageId }
    : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SMS_TYPES: ReadonlySet<NotificationType> = new Set(SMS_NOTIFICATION_TYPES);

const isRich = (p: Record<string, unknown>): p is Record<string, unknown> & RichPayload =>
  typeof p.rich === 'object' && p.rich !== null && Array.isArray(p.files);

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
    @Inject(ChildNotificationSettingsService)
    private readonly childSettings: ChildNotificationSettingsService,
    @Inject(BotBlocksService) private readonly botBlocks: BotBlocksService,
  ) {}

  /**
   * Bildirishnoma yuborish (AC: T-109 notify API). Qaytaradi: bildirishnoma ID'si (BullMQ job
   * ID'si emas); turi o'chirilgan yoki dedupe — `null`.
   */
  async notify(params: NotifyParams): Promise<string | null> {
    const enabled = await this.isTypeEnabled(params.userId, params.type);
    if (!enabled || !(await this.isChildEnabled(params))) return null;

    const [user] = await this.db.select().from(users).where(eq(users.id, params.userId));
    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    }

    const recipient = user.telegramId ? user.telegramId.toString() : user.phone;
    const branchId = params.branchId ?? DEFAULT_BRANCH_ID;
    const rendered = renderNotificationTemplate(params.type, params.payload);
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
      payload: params.payload,
      status: 'queued',
      dedupeKey: params.dedupeKey,
    });

    if (!notif) return null;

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
   * Har xabar ostida — Mini App (Q-99: hamma ish ilova ichida, tashqi sayt yo'q). `actions` —
   * botdagi qaror tugmalari (T-229: ustoz kartasi), ilova tugmasidan yuqorida. T-262: ilova tugmasi
   * turga qarab ish tugmasi («Natijani koʻrish», «Toʻlash» …) va kerakli ekranga deep link.
   * `appButton: false` — faqat javob tugmalari («Nega kelmadi?», BR-31a).
   */
  withAppButton<T extends object>(
    message: T,
    payload: Record<string, unknown> = {},
    type?: NotificationType,
  ) {
    const button = primaryButton(this.env.get('TELEGRAM_MINIAPP_URL'), type, payload);
    const rows = parseActions(payload['actions']).map((row) =>
      row.map((b) => ({ text: b.text, callback_data: b.data })),
    );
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
    const base = { chatId, notificationId: notif.id };
    try {
      if (isRich(payload)) {
        await this.enqueueRich(
          { base, type: notif.type },
          payload,
          telegramMessage(rendered),
          dedupeKey,
        );
        return;
      }
      await this.telegramOutbox.enqueue(
        {
          ...base,
          method: 'sendMessage',
          payload: this.withAppButton(telegramMessage(rendered), payload, notif.type),
        },
        { dedupeKey },
      );
      const copy = copyOf(payload);
      if (copy)
        await this.telegramOutbox.enqueue(
          { ...base, method: 'copyMessage', payload: copy },
          { dedupeKey: dedupeKey && `${dedupeKey}-copy` },
        );
      if (typeof payload.fileId === 'string')
        await this.telegramOutbox.enqueue(
          {
            ...base,
            method: payload.fileType === 'image' ? 'sendPhoto' : 'sendDocument',
            payload: {},
            file: { id: payload.fileId, name: String(payload.fileName ?? 'fayl') },
          },
          { dedupeKey: dedupeKey && `${dedupeKey}-file` },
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
    job: { base: { chatId: string; notificationId: string }; type: NotificationType },
    payload: RichPayload,
    text: object,
    dedupeKey: string | undefined,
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

  async notifyStaff(task: StaffTask): Promise<void> {
    for (const userId of await this.staff.linkedManagerIds(task.roles))
      await this.notify({
        userId,
        type: 'staff_task',
        dedupeKey: `${task.dedupeKey}-${userId}`,
        payload: { title: task.title, body: task.body },
      });
  }

  /** T-266: ota-ona shu farzand uchun bu turni oʻchirgan boʻlsa — yuborilmaydi (`payload.studentId`). */
  private async isChildEnabled(params: NotifyParams): Promise<boolean> {
    const sid = params.payload['studentId'];
    if (typeof sid !== 'string' || !UUID.test(sid)) return true;
    return this.childSettings.isEnabled(params.userId, sid, params.type);
  }

  private async isTypeEnabled(userId: string, type: NotificationType): Promise<boolean> {
    if (isNotificationMandatory(type)) return true;
    const prefs = await this.repo.getUserPreferences(userId);
    const userPref = prefs.find((p) => p.type === type);
    return userPref ? userPref.enabled : true;
  }

  /** Foydalanuvchi bildirishnoma sozlamalarini oladi */
  async getUserPreferences(userId: string, role?: RoleCode): Promise<NotificationPreference[]> {
    const stored = await this.repo.getUserPreferences(userId);
    const storedMap = new Map(stored.map((s) => [s.type, s.enabled]));

    const shown = NOTIFICATION_TYPES.filter((x) => shownFor(x, role));
    return shown.map((type) => {
      const isMandatory = isNotificationMandatory(type);
      const enabled = isMandatory ? true : (storedMap.get(type) ?? true);
      return {
        type,
        enabled,
        isMandatory,
        titleUz: NOTIFICATION_TITLES_UZ[type] ?? type,
      };
    });
  }

  /** Foydalanuvchi sozlamalarini yangilaydi (FR-RPT-4) */
  async updateUserPreferences(
    userId: string,
    updates: Partial<Record<NotificationType, boolean>>,
    role?: RoleCode,
  ): Promise<NotificationPreference[]> {
    for (const type of NOTIFICATION_TYPES) {
      const enabled = updates[type];
      if (enabled === undefined) continue;
      const validation = validatePreferenceUpdate(type, enabled);
      if (!validation.valid) {
        throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', validation.reason);
      }
      await this.repo.upsertUserPreference(userId, type, enabled);
    }
    return this.getUserPreferences(userId, role);
  }

  /** Admin uchun "yetib bormagan xabarlar" ro'yxati */
  async getUndelivered(
    branchId: string,
    status?: 'failed' | 'blocked',
  ): Promise<UndeliveredNotificationItem[]> {
    const rows = await this.repo.getUndelivered(branchId, status);
    return rows.map((r) => ({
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
