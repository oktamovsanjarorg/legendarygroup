import { Inject, Injectable } from '@nestjs/common';
import { type Database, type studentJoinRequests, users } from '@lg/db';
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
        payload: { title: c.title, body: c.body, actions: c.actions },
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
