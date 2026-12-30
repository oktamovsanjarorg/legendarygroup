import { Inject, Injectable } from '@nestjs/common';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';

/** Telegram Bot API usuli va uning parametrlari (faqat ishlatiladiganlar). */
export interface TelegramMessage {
  method:
    | 'sendMessage'
    | 'sendDocument'
    | 'sendPhoto'
    | 'editMessageText'
    | 'sendRichMessage'
    // ADR 0012: ota-ona yuborgan rasm/ovoz xodimga (va xodimniki egasiga) — asl xabar nusxasi.
    | 'copyMessage';
  chatId: string;
  payload: Record<string, unknown>;
  /** Bildirishnoma (T-109) — yakuniy xatoda `TelegramSendFailed` shu ID bilan. */
  notificationId?: string;
  /** `sendDocument`/`sendPhoto`: saqlangan fayl (multipart bilan yuboriladi, havola emas). */
  file?: { id: string; name: string };
  /**
   * `sendRichMessage` (T-213, Bot API 10.3): xabar ichidagi fayl bloklari — `attach://<attach>`
   * nomi bilan multipart'da yuboriladi.
   */
  files?: { id: string; name: string; attach: string }[];
  /** `sendRichMessage` rad etilsa (4xx) — shu oddiy xabar va `files` alohida hujjat bo'lib ketadi. */
  fallback?: Record<string, unknown>;
  /** BR-31a: sokin soatda (22:00–08:00) yuborilsa — ovozsiz (`disable_notification`). */
  silentAtNight?: boolean;
}

export const SEND_ATTEMPTS = 8;

/**
 * BullMQ 6: `:` bor jobId faqat 3 qismli bo'lsa qabul qilinadi (eski repeat formati), aks holda
 * `Custom Id cannot contain :` — xabar navbatga tushmaydi. Deterministik almashtirish: bir xil
 * kalit — bir xil jobId, dedupe saqlanadi.
 */
export const toJobId = (dedupeKey: string | undefined): string | undefined =>
  dedupeKey?.replaceAll(':', '_');

/**
 * Chiquvchi Telegram xabarlari navbati (CLAUDE.md: xabar yuborish faqat navbat orqali).
 * Odatda `notifications` moduli (T-109) chaqiradi. `dedupeKey` — bir hodisa uchun bitta xabar
 * (masalan `attendance:<lessonId>:<studentId>`), BullMQ `jobId` sifatida.
 */
@Injectable()
export class TelegramOutbox {
  constructor(@Inject(QueueService) private readonly queues: QueueService) {}

  async enqueue(
    message: TelegramMessage,
    opts: { dedupeKey?: string; delayMs?: number } = {},
  ): Promise<string> {
    const job = await this.queues.queue(QUEUES.telegram).add(message.method, message, {
      jobId: toJobId(opts.dedupeKey),
      delay: opts.delayMs,
      attempts: SEND_ATTEMPTS,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: { age: 7 * 24 * 60 * 60 },
      removeOnFail: false,
    });
    return job.id ?? '';
  }

  /**
   * Hali ketmagan xabarni navbatdan olib tashlaydi. `sent` — ketgan yoki hozir ketyapti (endi
   * toʻxtatib boʻlmaydi); `unknown` — navbatda bunday xabar yoʻq (tugagani 7 kun saqlanadi).
   */
  async cancel(dedupeKey: string): Promise<'removed' | 'sent' | 'unknown'> {
    const job = await this.queues.queue(QUEUES.telegram).getJob(toJobId(dedupeKey) ?? '');
    if (!job) return 'unknown';
    const state = await job.getState();
    if (state === 'completed' || state === 'active') return 'sent';
    // Aynan shu payt ishchi olib qoʻysa — `remove` rad etadi: xabar ketyapti.
    return job.remove().then(
      () => 'removed' as const,
      () => 'sent' as const,
    );
  }
}
