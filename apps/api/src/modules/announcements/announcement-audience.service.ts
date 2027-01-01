import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AnnouncementRecipients,
  type AnnouncementTargetType,
  DEFAULT_BRANCH_ID,
  type NoticeAudience,
} from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { BotBlocksService } from '../bot-blocks/index.js';
import { DebtorsService } from '../billing/index.js';
import { NotificationsService } from '../notifications/index.js';
import {
  type AudienceRecipient,
  AnnouncementAudienceRepository,
} from './announcement-audience.repository.js';

/** Kimga yuboriladi: yagona tavsif (oldindan ko'rish va yaratish bir xil ishlatadi). */
export interface AudienceSpec {
  targetType: AnnouncementTargetType;
  targetId?: string | null;
  recipients: AnnouncementRecipients;
  groupIds?: string[];
  place?: string | null;
  subject?: string | null;
}

export interface Audience {
  recipients: AudienceRecipient[];
  /** Botni bloklagan qabul qiluvchilar (`userId`) — ularga xabar bormaydi. */
  blocked: Set<string>;
}

/** Auditoriyani hisoblash va ustoz doirasi (Q-62). */
@Injectable()
export class AnnouncementAudienceService {
  constructor(
    @Inject(AnnouncementAudienceRepository) private readonly repo: AnnouncementAudienceRepository,
    @Inject(DebtorsService) private readonly debtors: DebtorsService,
    @Inject(BotBlocksService) private readonly botBlocks: BotBlocksService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  private groupsOf(spec: Pick<AudienceSpec, 'targetId' | 'groupIds'>): string[] {
    return spec.groupIds?.length ? spec.groupIds : spec.targetId ? [spec.targetId] : [];
  }

  /** Ustoz — faqat o'zi asosiy ustoz bo'lgan guruh(lar)ga; ota-ona — hech qachon. */
  async assertScope(actor: RequestUser, spec: AudienceSpec): Promise<void> {
    if (actor.role === 'guardian') throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    if (actor.role !== 'teacher') return;
    const ids = this.groupsOf(spec);
    if (spec.targetType !== 'group' || ids.length === 0)
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    for (const id of ids)
      if (!(await this.repo.isMainTeacher(actor.id, id, this.clock.today())))
        throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
  }

  async resolve(spec: AudienceSpec): Promise<Audience> {
    const studentIds = await this.studentIds(spec);
    const list: AudienceRecipient[] = [];
    // T-568: sozlamada «Markaz eʼlonlari» oʻchirilgan tomon qabul qiluvchi hisoblanmaydi.
    if (
      spec.recipients !== 'students' &&
      (await this.notifications.isAllowed('guardian', 'announcement'))
    )
      list.push(...(await this.repo.guardiansOf(studentIds)));
    if (
      spec.recipients !== 'guardians' &&
      (await this.notifications.isAllowed('student', 'announcement'))
    )
      list.push(...(await this.repo.studentsOf(studentIds)));
    const recipients = [...new Map(list.map((r) => [r.userId, r])).values()];
    const blocked = await this.botBlocks.blockedAmong(recipients.map((r) => r.userId));
    return { recipients, blocked };
  }

  /**
   * Yuborish paytidagi ro'yxat: `now` — hozir oladiganlar, `keep` — auditoriyada qolganlar (shu
   * orada sozlamada o'chirilgan tomon ham: u «o'chirilgan» deb belgilanadi, jimgina yo'qolmaydi).
   */
  async refresh(spec: AudienceSpec): Promise<{ now: AudienceRecipient[]; keep: string[] }> {
    const { recipients } = await this.resolve(spec);
    const ids = await this.studentIds(spec);
    const all = [
      ...(spec.recipients === 'students' ? [] : await this.repo.guardiansOf(ids)),
      ...(spec.recipients === 'guardians' ? [] : await this.repo.studentsOf(ids)),
    ];
    return { now: recipients, keep: [...new Set(all.map((r) => r.userId))] };
  }

  /** E'lon kimga «qaysi tomon» bo'lib boradi: o'zi ham o'quvchi, ham ota-ona — yoqilgani. */
  async sidesOf(
    userIds: string[],
    recipients: AnnouncementRecipients,
  ): Promise<Map<string, NoticeAudience>> {
    const order: NoticeAudience[] =
      recipients === 'guardians'
        ? ['guardian']
        : recipients === 'students'
          ? ['student']
          : ['guardian', 'student'];
    const on: NoticeAudience[] = [];
    for (const side of order)
      if (await this.notifications.isAllowed(side, 'announcement')) on.push(side);
    const sides = await this.repo.sidesAmong(userIds);
    const pick = (own: ReadonlySet<NoticeAudience>) =>
      on.find((s) => own.has(s)) ?? order.find((s) => own.has(s)) ?? 'guardian';
    return new Map(userIds.map((id) => [id, pick(sides.get(id) ?? new Set())]));
  }

  private async studentIds(spec: AudienceSpec): Promise<string[]> {
    const today = this.clock.today();
    const filter = { place: spec.place, subject: spec.subject };
    const { targetType: type } = spec;
    if (type === 'debtors') return this.debtors.debtorStudentIds(DEFAULT_BRANCH_ID);
    if (type === 'all' && !filter.place && !filter.subject)
      return this.repo.activeStudentIds(DEFAULT_BRANCH_ID);
    if (type === 'all') return this.repo.enrolledStudentIds({ any: true }, today, filter);
    if (type === 'group') {
      const groupIds = this.groupsOf(spec);
      if (groupIds.length === 0) this.missing();
      return this.repo.enrolledStudentIds({ groupIds }, today);
    }
    if (!spec.targetId) this.missing();
    return this.repo.enrolledStudentIds({ courseId: spec.targetId as string }, today);
  }

  private missing(): never {
    throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', { field: 'targetId' });
  }
}
