import { Inject, Injectable } from '@nestjs/common';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';
import { toJobId } from '../telegram/index.js';
import { SMS_SENDER, type SmsJob, type SmsSender } from './sms-sender.js';

export const SMS_ATTEMPTS = 5;

/** Chiquvchi SMS navbati (xabar yuborish faqat navbat orqali). `SMS_PROVIDER=off` — kanal o'chiq. */
@Injectable()
export class SmsOutbox {
  constructor(
    @Inject(QueueService) private readonly queues: QueueService,
    @Inject(SMS_SENDER) private readonly sender: SmsSender | null,
  ) {}

  enabled(): boolean {
    return this.sender !== null;
  }

  async enqueue(job: SmsJob, dedupeKey?: string): Promise<void> {
    await this.queues.queue(QUEUES.sms).add('send', job, {
      jobId: toJobId(dedupeKey && `sms-${dedupeKey}`),
      attempts: SMS_ATTEMPTS,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: { age: 7 * 24 * 60 * 60 },
      removeOnFail: false,
    });
  }
}
