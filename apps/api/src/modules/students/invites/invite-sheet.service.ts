import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  INVITE_CARD_TTL_DAYS,
  type SendInviteSheetRequest,
  type SendInviteSheetResult,
} from '@lg/contracts';
import { type Database, enrollments, students } from '@lg/db';
import type { Clock } from '@lg/domain';
import { formatDateShort, inviteSheetMessages as m } from '@lg/i18n';
import { and, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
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
import { qrImage } from './invite-image.js';
import { cardsPdf, type InviteCard } from './invite-pdf.js';
import { assertStaff, JoinInvitesService } from './join-invites.service.js';
import { cardsFile, posterFile, type QrFile, sendQrFile } from './qr-delivery.js';

const until = (expiresAt: string): string => formatDateShort(new Date(expiresAt));
/** Qogʻozda «7 kun» yetmaydi: qachon chop etilgani koʻrinmaydi, shuning uchun oxirgi kuni yoziladi. */
export const sheetHint = {
  guardian: (e: string) => `Ota-ona: Telegramda skanerlang (${until(e)} gacha)`,
  student: (e: string) => `Oʻquvchi: Telegramda skanerlang (${until(e)} gacha)`,
  group: (e: string) => `Telefon kamerasini shu rasmga tuting (${until(e)} gacha ishlaydi)`,
};
const TITLES = { guardian: 'ota-onalarni ulash', student: 'oʻquvchilarni ulash' } as const;

interface Sheet {
  file: QrFile;
  count: number;
}

/** Bitta QR → rasm: nomi, QR, yoʻriqnoma; tagida — kimga va qachongacha. */
async function poster(
  kind: 'guardian' | 'student' | 'group',
  card: { name: string; url: string; expiresAt: string },
): Promise<Sheet> {
  const png = await qrImage({
    name: card.name,
    url: card.url,
    hint: sheetHint[kind](card.expiresAt),
  });
  const caption = m.poster
    .replace('{name}', card.name)
    .replace('{who}', m.who[kind])
    .replace('{date}', until(card.expiresAt));
  return { file: posterFile(png, caption), count: 1 };
}

/**
 * Chop etish (F-01, T-558): bitta QR soʻragan xodimning bot chatiga rasm, koʻp kartali varaq PDF boʻlib boradi — Telegram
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
    await sendQrFile(
      { files: this.files, notifications: this.notifications },
      { ctx, userId: user.id },
      sheet.file,
    );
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
      return card ? poster(req.kind, card) : null;
    }
    const title = (await this.groups.namesOf([req.groupId])).get(req.groupId) ?? '';
    if (req.kind === 'group') {
      const { url, expiresAt } = await this.joins.openGroup(ctx, user, req.groupId, false);
      if (!url || !expiresAt) return null;
      return poster('group', { name: title, url, expiresAt });
    }
    const ids =
      req.kind === 'guardian'
        ? await this.coverage.missingInGroup(req.groupId)
        : await this.unlinked(req.groupId);
    const cards = await this.cards(ctx, user, ids, req.kind);
    if (cards.length === 0) return null;
    const pdf = await cardsPdf(`${title} - ${TITLES[req.kind]}`, cards);
    return { file: cardsFile(pdf, title, cards.length), count: cards.length };
  }

  private async cards(
    ctx: AuditContext,
    user: RequestUser,
    ids: readonly string[],
    kind: 'guardian' | 'student',
  ): Promise<(InviteCard & { expiresAt: string })[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: students.id, name: students.fullName })
      .from(students)
      .where(inArray(students.id, [...ids]));
    const out: (InviteCard & { expiresAt: string })[] = [];
    for (const r of rows.sort((a, b) => a.name.localeCompare(b.name))) {
      const { url, expiresAt } =
        kind === 'guardian'
          ? await this.guardians.create(ctx, user, r.id, INVITE_CARD_TTL_DAYS)
          : await this.joins.createForStudent(ctx, user, r.id, INVITE_CARD_TTL_DAYS);
      out.push({ name: r.name, hint: sheetHint[kind](expiresAt), url, expiresAt });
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
