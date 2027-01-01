import { describe, expect, it } from 'vitest';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import type { ParentDigestService } from './parent-digest.service.js';
import { ReportsCron } from './reports.cron.js';

describe('T-638: ota-ona hisoboti bitta daqiqaga bogʻliq emas (FR-RPT-2, FR-RPT-3)', () => {
  const jobs = new CronJobs();
  new ReportsCron(jobs, {} as ParentDigestService).onModuleInit();

  it.each([
    ['reports.parent-digest-weekly', 19],
    ['reports.parent-digest-monthly', 18],
  ])('%s: %i:00 dan 21:00 gacha har soat, tungi jimlikka kirmaydi', (id, from) => {
    const [minute, hours] = jobs.get(id)!.pattern.split(' ');
    expect([minute, hours]).toEqual(['0', `${from}-21`]);
  });

  it('hech kim oʻqimaydigan jadval yangilanmaydi', () => {
    expect(jobs.all().map((j) => j.id)).toEqual([
      'reports.parent-digest-weekly',
      'reports.parent-digest-monthly',
    ]);
  });
});
