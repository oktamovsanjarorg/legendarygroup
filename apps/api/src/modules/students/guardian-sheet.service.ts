import { Inject, Injectable } from '@nestjs/common';
import { GUARDIAN_INVITE_TTL_DAYS } from '@lg/contracts';
import { students, type Database } from '@lg/db';
import { inArray } from 'drizzle-orm';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { GroupsQueryService } from '../org/index.js';
import { GuardianCoverageService } from './guardian-coverage.service.js';
import { GuardianInvitesService } from './guardian-invites.service.js';
import { cardsPdf, type InviteCard } from './invites/invite-pdf.js';

/**
 * F-01 (Q-9 a): guruh uchun chop etiladigan QR varaq — ota-onasi botda yoʻq har oʻquvchiga bitta
 * karta (oʻz bir martalik havolasi, 7 kun). Varaq har soʻralganda yangi havolalar yaratadi.
 */
@Injectable()
export class GuardianSheetService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(GuardianCoverageService) private readonly coverage: GuardianCoverageService,
    @Inject(GuardianInvitesService) private readonly invites: GuardianInvitesService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
  ) {}

  /** Guruhda ota-onasiz oʻquvchi boʻlmasa — `null` (varaq kerak emas). */
  async build(
    ctx: AuditContext,
    user: RequestUser,
    groupId: string,
  ): Promise<{ pdf: Buffer; count: number; groupName: string } | null> {
    const ids = await this.coverage.missingInGroup(groupId);
    if (ids.length === 0) return null;
    const rows = await this.db
      .select({ id: students.id, fullName: students.fullName })
      .from(students)
      .where(inArray(students.id, ids));
    const names = await this.groups.namesOf([groupId]);
    const groupName = names.get(groupId) ?? '';
    const hint = `Ota-ona: Telegramda skanerlang (${GUARDIAN_INVITE_TTL_DAYS} kun)`;
    const cards: InviteCard[] = [];
    for (const r of rows.sort((a, b) => a.fullName.localeCompare(b.fullName))) {
      const invite = await this.invites.create(ctx, user, r.id);
      cards.push({ name: r.fullName, hint, url: invite.url });
    }
    const pdf = await cardsPdf(`${groupName} - ota-onalarni ulash`, cards);
    return { pdf, count: cards.length, groupName };
  }
}
