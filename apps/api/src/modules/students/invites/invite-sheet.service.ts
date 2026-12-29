import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  JOIN_INVITE_TTL_DAYS,
  type SendInviteSheetRequest,
  type SendInviteSheetResult,
} from '@lg/contracts';
import { type Database, enrollments, students } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';
import type { AuditContext } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { FilesService } from '../../files/index.js';
import { NotificationsService } from '../../notifications/index.js';
import { GroupScopeService, GroupsQueryService } from '../../org/index.js';
import { GuardianCoverageService } from '../guardian-coverage.service.js';
import { GuardianInvitesService } from '../guardian-invites.service.js';
import { StudentScopeService } from '../student-scope.service.js';
import { cardsPdf, type InviteCard, posterPdf } from './invite-pdf.js';
import { assertStaff, JoinInvitesService } from './join-invites.service.js';

const HINTS = {
  guardian: `Ota-ona: Telegramda skanerlang (${JOIN_INVITE_TTL_DAYS} kun)`,
  student: `Oʻquvchi: Telegramda skanerlang (${JOIN_INVITE_TTL_DAYS} kun)`,
  group: `Telefon kamerasini shu rasmga tuting (${JOIN_INVITE_TTL_DAYS} kun ishlaydi)`,
} as const;
const TITLES = { guardian: 'ota-onalarni ulash', student: 'oʻquvchilarni ulash' } as const;

interface Sheet {
  pdf: Buffer;
  count: number;
  title: string;
}

/**
 * Chop etish (F-01, T-558): QR varaq soʻragan xodimning bot chatiga PDF boʻlib boradi — Telegram
 * ichidagi sahifadan toʻgʻridan-toʻgʻri chop etib boʻlmaydi.
 */
@Injectable()
export class InviteSheetService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(GuardianCoverageService) private readonly coverage: GuardianCoverageService,
    @Inject(GuardianInvitesService) private readonly guardians: GuardianInvitesService,
    @Inject(JoinInvitesService) private readonly joins: JoinInvitesService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  async send(
    ctx: AuditContext,
    user: RequestUser,
    req: SendInviteSheetRequest,
  ): Promise<SendInviteSheetResult> {
    assertStaff(user);
    if ('groupId' in req) await this.groupScope.assertVisible(user, req.groupId);
    else await this.studentScope.assertVisible(user, req.studentId);
    if (!(await this.notifications.hasTelegram(user.id)))
      throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
    const sheet = await this.build(ctx, user, req);
    if (!sheet) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const stored = await this.files.ingest(
      sheet.pdf,
      { purpose: 'report_export', declaredMime: 'application/pdf', uploadedBy: user.id },
      ctx,
    );
    await this.notifications.notify({
      userId: user.id,
      type: 'report_file',
      dedupeKey: `invite-sheet-${uuidv7()}`,
      payload: {
        title: `QR varaq: ${sheet.title}`,
        body: '',
        fileId: stored.id,
        fileName: 'qr-varaq.pdf',
        fileType: 'document',
      },
    });
    return { status: 'queued', count: sheet.count };
  }

  /** Kimga kerakligi qolmagan boʻlsa (hammasi ulangan) — `null`. */
  private async build(
    ctx: AuditContext,
    user: RequestUser,
    req: SendInviteSheetRequest,
  ): Promise<Sheet | null> {
    if (!('groupId' in req)) {
      const [card] = await this.cards(ctx, user, [req.studentId], req.kind);
      return card ? { pdf: await posterPdf(card), count: 1, title: card.name } : null;
    }
    const title = (await this.groups.namesOf([req.groupId])).get(req.groupId) ?? '';
    if (req.kind === 'group') {
      const { url } = await this.joins.openGroup(ctx, user, req.groupId, false);
      if (!url) return null;
      return { pdf: await posterPdf({ name: title, hint: HINTS.group, url }), count: 1, title };
    }
    const ids =
      req.kind === 'guardian'
        ? await this.coverage.missingInGroup(req.groupId)
        : await this.unlinked(req.groupId);
    const cards = await this.cards(ctx, user, ids, req.kind);
    if (cards.length === 0) return null;
    const pdf = await cardsPdf(`${title} - ${TITLES[req.kind]}`, cards);
    return { pdf, count: cards.length, title };
  }

  private async cards(
    ctx: AuditContext,
    user: RequestUser,
    ids: readonly string[],
    kind: 'guardian' | 'student',
  ): Promise<InviteCard[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: students.id, name: students.fullName })
      .from(students)
      .where(inArray(students.id, [...ids]));
    const out: InviteCard[] = [];
    for (const r of rows.sort((a, b) => a.name.localeCompare(b.name))) {
      const { url } =
        kind === 'guardian'
          ? await this.guardians.create(ctx, user, r.id)
          : await this.joins.createForStudent(ctx, user, r.id);
      out.push({ name: r.name, hint: HINTS[kind], url });
    }
    return out;
  }

  /** Guruhda bugun oʻqiyotgan, oʻzi botga ulanmaganlar. */
  private async unlinked(groupId: string): Promise<string[]> {
    const today = this.clock.today();
    const rows = await this.db
      .selectDistinct({ id: students.id })
      .from(students)
      .innerJoin(enrollments, eq(enrollments.studentId, students.id))
      .where(
        and(
          eq(enrollments.groupId, groupId),
          lte(enrollments.startDate, today),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
          isNull(students.archivedAt),
          isNull(students.userId),
        ),
      );
    return rows.map((r) => r.id);
  }
}
