import { Inject, Injectable, Logger } from '@nestjs/common';
import { PARENT_INVITE_GAP_DAYS } from '@lg/contracts';
import { type Database, students, users } from '@lg/db';
import type { Clock } from '@lg/domain';
import { botMessages } from '@lg/i18n';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { studentNotArchived } from '../../common/db/archive.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { NotificationsService } from '../notifications/index.js';
import { guardiansOnBot } from './student-list-extras.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Botning «Xush kelibsiz» javobidan keyin kelsin. */
const AFTER_WELCOME_MS = 5000;

/** Botda bor oʻquvchi: `askedAt` — oxirgi soʻralgan vaqt, `ready` — hozir yana soʻrasa boʻladi. */
export interface ParentInviteTarget {
  studentId: string;
  userId: string;
  askedAt: Date | null;
  ready: boolean;
}

/**
 * «Endi ota-onangizni ulang» — botda bor, ota-onasi yoʻq oʻquvchiga. Tugma botdagi mavjud
 * `inv:me` oqimini ochadi (QR va «Ota-onamga yuborish»). Bir oʻquvchiga 3 kunda bir marta.
 */
@Injectable()
export class ParentInviteNoticeService {
  private readonly log = new Logger(ParentInviteNoticeService.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  /** Berilganlardan botda bor va ota-onasidan hech biri botda emaslari. */
  async targets(studentIds: readonly string[]): Promise<ParentInviteTarget[]> {
    if (studentIds.length === 0) return [];
    const ids = [...studentIds];
    const linked = new Set(await guardiansOnBot(this.db, ids));
    const rows = await this.db
      .select({ studentId: students.id, userId: users.id })
      .from(students)
      .innerJoin(users, eq(users.id, students.userId))
      .where(
        and(
          inArray(students.id, ids),
          isNotNull(users.telegramId),
          studentNotArchived(students.id),
        ),
      );
    const open = rows.filter((r) => !linked.has(r.studentId));
    const asked = await this.notifications.lastCreated(
      'parent_invite',
      open.map((r) => r.userId),
    );
    const since = this.clock.now().getTime() - PARENT_INVITE_GAP_DAYS * DAY_MS;
    return open.map((r) => {
      const askedAt = asked.get(r.userId) ?? null;
      return { ...r, askedAt, ready: !askedAt || askedAt.getTime() <= since };
    });
  }

  /** Xodim tugmasi: tayyorlarining hammasiga; tunda bosilsa — ertalab yetib boradi. */
  async remind(studentIds: readonly string[]): Promise<number> {
    return this.send(await this.targets(studentIds), { night: 'defer' });
  }

  /** Oʻquvchi hozirgina ulandi. Xabar ketmasa ham ulanish bekor boʻlmaydi. */
  async afterLink(studentId: string): Promise<void> {
    try {
      const sendAt = new Date(this.clock.now().getTime() + AFTER_WELCOME_MS).toISOString();
      await this.send(await this.targets([studentId]), { sendAt });
    } catch (err) {
      this.log.error(`parent_invite yuborilmadi (student ${studentId}): ${String(err)}`);
    }
  }

  private async send(
    targets: readonly ParentInviteTarget[],
    extra: Record<string, unknown>,
  ): Promise<number> {
    const day = this.clock.today();
    let sent = 0;
    for (const t of targets.filter((x) => x.ready)) {
      const id = await this.notifications.notify({
        userId: t.userId,
        type: 'parent_invite',
        dedupeKey: `parent-invite-${t.studentId}-${day}`,
        payload: {
          ...extra,
          appButton: false,
          actions: [[{ text: botMessages.join.inviteShare, data: 'inv:me' }]],
        },
      });
      if (id) sent += 1;
    }
    return sent;
  }
}
