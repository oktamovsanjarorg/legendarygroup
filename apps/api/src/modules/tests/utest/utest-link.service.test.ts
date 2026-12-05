import { FixedClock } from '@lg/domain';
import { describe, expect, it } from 'vitest';
import type { AuditService } from '../../../common/audit/audit.service.js';
import { SYSTEM_ACTOR } from '../../../common/audit/audit.service.js';
import type { RequestUser } from '../../auth/index.js';
import type { NotificationsService } from '../../notifications/index.js';
import type { GroupScopeService } from '../../org/index.js';
import type { TestsRepository } from '../tests.repository.js';
import { UtestLinkService } from './utest-link.service.js';
import type { UtestRepository } from './utest.repository.js';

/** ADR 0010: env yo'q — bog'lanish o'chiq, hech narsaga tegmaydi. */
describe('UtestLinkService — UTEST_API_URL/KEY yo‘q', () => {
  const service = new UtestLinkService(
    null,
    {} as UtestRepository,
    {} as TestsRepository,
    {} as GroupScopeService,
    {} as AuditService,
    new FixedClock(new Date('2026-12-05T10:00:00Z')),
    {} as NotificationsService,
  );
  const actor = { id: 'u1', role: 'teacher', sessionId: null, pv: 1 } as RequestUser;

  it.each([
    ['ulash', () => service.link(actor, 'b1', { groupId: 'g1', code: 'AB12CD' }, SYSTEM_ACTOR)],
    ['sinxron', () => service.sync(actor, 't1', SYSTEM_ACTOR)],
  ])('%s — 503 UTEST_DISABLED', async (_n, run) => {
    await expect(run()).rejects.toMatchObject({
      status: 503,
      response: { code: 'UTEST_DISABLED' },
    });
  });
});
