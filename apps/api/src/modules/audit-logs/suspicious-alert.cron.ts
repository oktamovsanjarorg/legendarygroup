import { botMessages as t, formatDateTime } from '@lg/i18n';
import { type Clock, evaluateActionSuspicion, SUSPICIOUS_ACTIONS } from '@lg/domain';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { NotificationsService } from '../notifications/index.js';
import { AuditLogRepository } from './audit-log.repository.js';

/** Oyna: cron 10 daqiqada; 1 soat — o'tkazib yuborilgan ishga tushirishlar ham qoplanadi. */
const LOOKBACK_MS = 60 * 60 * 1000;
const HIGH_RISK = SUSPICIOUS_ACTIONS.filter((a) => evaluateActionSuspicion(a).riskLevel === 'high');

/**
 * T-404 (FR-AUD-2): yuqori xavfli amal (storno, refund, qarzni kechirish) — Direktorga bot
 * xabari. O'rta xavfli (chegirma, o'tgan davomat) — faqat «Shubhali harakatlar» ro'yxatida
 * (shovqin bo'lmasin). Idempotent: dedupe — audit yozuvi ID'si.
 */
@Injectable()
export class SuspiciousAlertCron implements OnModuleInit {
  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(AuditLogRepository) private readonly repo: AuditLogRepository,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'audit.suspicious-alert',
      pattern: '*/10 * * * *',
      run: async () => {
        await this.run();
      },
    });
  }

  async run(): Promise<number> {
    const since = new Date(this.clock.now().getTime() - LOOKBACK_MS);
    const rows = await this.repo.suspiciousActionsSince(since, HIGH_RISK);
    for (const r of rows) {
      const rule = evaluateActionSuspicion(r.action);
      await this.notifications.notifyStaff({
        roles: ['director'],
        title: t.staffTask.suspiciousTitle.replace('{title}', rule.title ?? r.action),
        body: t.staffTask.suspiciousBody
          .replace('{actor}', r.actorName ?? '—')
          .replace('{time}', formatDateTime(r.at)),
        dedupeKey: `suspicious-${r.id}`,
      });
    }
    return rows.length;
  }
}
