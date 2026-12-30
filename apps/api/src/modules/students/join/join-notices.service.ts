import { Inject, Injectable } from '@nestjs/common';
import { type Database, guardians, students, type studentJoinRequests, users } from '@lg/db';
import { botMessages } from '@lg/i18n';
import { eq } from 'drizzle-orm';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { NotificationCardService, NotificationsService } from '../../notifications/index.js';
import { joinCard } from './join-card.js';
import { JoinQueryService } from './join-query.service.js';

type JoinRow = typeof studentJoinRequests.$inferSelect;

const INVITE_ACTION = [[{ text: '👨‍👩‍👧 Ota-onangizni ulang', data: 'inv:me' }]];

/** Qoʻshilish soʻrovi haqidagi xabarlar: xodimga karta, avtomatik ulanish, oʻquvchiga «qabul». */
@Injectable()
export class JoinNoticesService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(NotificationCardService) private readonly cards: NotificationCardService,
    @Inject(JoinQueryService) private readonly query: JoinQueryService,
  ) {}

  /**
   * Har oluvchiga oʻz kartasi (ustoz — oʻz guruhlari). Bitta soʻrov — bitta karta: oʻquvchi
   * raqamini qayta yozsa, yangi karta emas, avvalgisi yangilanadi (ikki marta kelmasin).
   */
  async sendCards(req: JoinRow): Promise<void> {
    const { suggestions, invitedGroup } = await this.query.cardFor(req);
    const ids = suggestions.map((s) => s.studentId);
    const card = { ...req, username: req.telegramUsername };
    for (const to of await this.query.recipients(ids, invitedGroup)) {
      const c = joinCard(card, suggestions, to, invitedGroup);
      await this.cards.upsert({
        userId: to.userId,
        type: 'staff_task',
        dedupeKey: `join-${req.id}-${to.userId}`,
        // Tunda ham darhol, lekin ovozsiz — xodimni uygʻotmasin.
        payload: { title: c.title, body: c.body, actions: c.actions, night: 'silent' },
      });
    }
  }

  /**
   * Avtomatik ulanish (T-221/T-231) — ustoz(lar) va adminga xabar; tugmalar bilan tuzatiladi
   * (T-232, egasi: «ustoz bilmasdan ota-ona qilib qoʻysa — bekor qilish imkoni kerak»).
   */
  async linked(n: {
    title: string;
    body: string;
    studentIds: string[];
    actions: { text: string; data: string }[][];
  }): Promise<void> {
    for (const to of await this.query.recipients(n.studentIds)) {
      if (!to.manager && to.groups.length === 0) continue;
      await this.notifications.notify({
        userId: to.userId,
        type: 'staff_task',
        dedupeKey: `join-linked-${n.actions.flat().at(-1)?.data ?? n.title}-${to.userId}`,
        payload: { title: n.title, body: n.body, actions: n.actions },
      });
    }
  }

  /**
   * «🚫 Begona»: odam kutib oʻtirmasin. Soʻrov boshiga bir marta. Shu Telegram boshqa yoʻl bilan
   * allaqachon ulangan boʻlsa (eskirgan soʻrov) — yozilmaydi.
   */
  async rejected(req: JoinRow): Promise<void> {
    const [linked] = await this.db
      .select({ student: students.id, guardian: guardians.id })
      .from(users)
      .leftJoin(students, eq(students.userId, users.id))
      .leftJoin(guardians, eq(guardians.userId, users.id))
      .where(eq(users.telegramId, req.telegramId));
    if (linked?.student || linked?.guardian) return;
    await this.notifications.toUnregistered(
      req.telegramId,
      botMessages.join.rejected,
      `join-rejected:${req.id}`,
    );
  }

  /** Qabul qilingan oʻquvchiga: «Ustoz sizni qabul qildi» + «Ota-onangizni ulang». */
  async welcome(telegramId: bigint, groupName: string | null): Promise<void> {
    const [u] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.telegramId, telegramId));
    if (!u) return;
    await this.notifications.notify({
      userId: u.id,
      type: 'student_accepted',
      payload: { groupName, actions: INVITE_ACTION },
    });
  }
}
