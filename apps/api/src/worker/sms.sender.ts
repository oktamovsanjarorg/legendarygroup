import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { type Job, UnrecoverableError } from 'bullmq';
import { QUEUES, QueueService } from '../common/queue/queue.service.js';
import { NotificationsRepository, NotificationsService } from '../modules/notifications/index.js';
import {
  maskPhone,
  SMS_SENDER,
  type SmsJob,
  SmsRejectedError,
  type SmsSender,
} from '../modules/sms/index.js';
import { attachDeadLetter } from './dead-letter.js';

/** Provayderlar odatda ~5–10 SMS/s ruxsat beradi; xavfsiz chegara. */
export const SMS_LIMIT = { max: 5, duration: 1000 } as const;

/**
 * T-314: SMS navbati iste'molchisi. Muvaffaqiyat → `sent`; rad (noto'g'ri raqam) → qayta urinilmaydi;
 * urinishlar tugasa → `failed` (W-22 da ko'rinadi, qo'lda qayta yuboriladi). `SMS_PROVIDER=off` — ishlamaydi.
 */
@Injectable()
export class SmsSenderWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(SmsSenderWorker.name);

  constructor(
    @Inject(QueueService) private readonly queues: QueueService,
    @Inject(SMS_SENDER) private readonly sender: SmsSender | null,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(NotificationsRepository) private readonly repo: NotificationsRepository,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.sender) return;
    const worker = this.queues.worker(QUEUES.sms, (job: Job<SmsJob>) => this.process(job), {
      limiter: SMS_LIMIT,
      concurrency: 2,
    });
    attachDeadLetter(worker, this.queues, this.logger);
    worker.on('failed', (job, err) => void this.onFailed(job as Job<SmsJob> | undefined, err));
    this.logger.log(`SMS: ${this.sender.name}`);
  }

  async process(job: Job<SmsJob>): Promise<{ status: 'sent'; providerId: string }> {
    if (!this.sender) throw new UnrecoverableError('SMS_DISABLED');
    const { notificationId, phone, text } = job.data;
    try {
      const { providerId } = await this.sender.send(phone, text);
      await this.notifications
        .markSent(notificationId)
        .catch((e: unknown) => this.logger.error({ err: e }, 'SMS: `sent` yozilmadi'));
      return { status: 'sent', providerId };
    } catch (err) {
      if (err instanceof SmsRejectedError) throw new UnrecoverableError(err.message);
      this.logger.warn(`SMS ${maskPhone(phone)}: ${(err as Error).message}`);
      throw err;
    }
  }

  async onFailed(job: Job<SmsJob> | undefined, err: Error): Promise<void> {
    if (!job) return;
    const exhausted = job.attemptsMade >= (job.opts.attempts ?? 1);
    if (!exhausted && err.name !== 'UnrecoverableError') return;
    await this.repo
      .updateStatus(job.data.notificationId, 'failed', {
        failedReason: `SMS: ${err.message}`.slice(0, 500),
      })
      .catch((e: unknown) => this.logger.error({ err: e }, 'SMS: `failed` yozilmadi'));
  }
}
