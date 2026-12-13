import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import type { QueueService } from '../common/queue/queue.service.js';
import type {
  NotificationsRepository,
  NotificationsService,
} from '../modules/notifications/index.js';
import { type SmsJob, SmsRejectedError, type SmsSender } from '../modules/sms/index.js';
import { SmsSenderWorker } from './sms.sender.js';

const failure = (p: Promise<unknown>): Promise<Error> =>
  p.then(
    () => {
      throw new Error('kutilgan xato boʻlmadi');
    },
    (e: unknown) => e as Error,
  );

const job = (attemptsMade = 1, attempts = 5) =>
  ({
    data: { notificationId: 'n1', phone: '+998901234567', text: 'salom' },
    attemptsMade,
    opts: { attempts },
  }) as unknown as Job<SmsJob>;

function make(send: SmsSender['send']) {
  const markSent = vi.fn().mockResolvedValue(undefined);
  const updateStatus = vi.fn().mockResolvedValue(undefined);
  const worker = new SmsSenderWorker(
    {} as QueueService,
    { name: 'stub', send },
    { markSent } as unknown as NotificationsService,
    { updateStatus } as unknown as NotificationsRepository,
  );
  return { worker, markSent, updateStatus };
}

describe('T-314 SmsSenderWorker', () => {
  it('yuborildi → sent', async () => {
    const { worker, markSent } = make(() => Promise.resolve({ providerId: 'p1' }));
    expect(await worker.process(job())).toEqual({ status: 'sent', providerId: 'p1' });
    expect(markSent).toHaveBeenCalledWith('n1');
  });

  it('provayder rad etdi → qayta urinilmaydi va darhol failed', async () => {
    const { worker, updateStatus } = make(() =>
      Promise.reject(new SmsRejectedError('INVALID_NUMBER')),
    );
    const err = await failure(worker.process(job()));
    expect(err.name).toBe('UnrecoverableError');
    await worker.onFailed(job(1), err);
    expect(updateStatus).toHaveBeenCalledWith('n1', 'failed', {
      failedReason: 'SMS: INVALID_NUMBER',
    });
  });

  it('vaqtinchalik xato: urinishlar tugaguncha holat oʻzgarmaydi', async () => {
    const { worker, updateStatus } = make(() => Promise.reject(new Error('timeout')));
    const err = await failure(worker.process(job()));
    expect(err.message).toBe('timeout');
    await worker.onFailed(job(2), err);
    expect(updateStatus).not.toHaveBeenCalled();
    await worker.onFailed(job(5), err);
    expect(updateStatus).toHaveBeenCalledWith('n1', 'failed', { failedReason: 'SMS: timeout' });
  });
});
