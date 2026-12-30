import { Inject, Injectable } from '@nestjs/common';
import {
  CHAT_TAGS,
  type ChatInbox,
  type ChatInboxRow,
  type ChatTag,
  DEFAULT_BRANCH_ID,
} from '@lg/contracts';
import type { ChatMessageRow } from '@lg/db';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DebtorsService } from '../billing/index.js';
import { NotificationHistoryService } from '../notifications/index.js';
import { PermissionsService } from '../rbac/index.js';
import { PeopleRosterService } from '../students/index.js';
import { replyDedupeKey } from './chat-content.js';
import { preview, PROBLEM_DAYS } from './chat-items.js';
import { ChatRepository } from './chat.repository.js';
import { type ChatActor, ChatService } from './chat.service.js';

const DAY_MS = 86_400_000;
/** Ustozga: qarz va tekinlik — pul maʼlumoti; ulanmagan va ketganlar unga chiqmaydi. */
const TEACHER_TAGS: ChatTag[] = ['noParent', 'fresh'];
const MONEY_TAGS: ReadonlySet<ChatTag> = new Set(['debtor', 'free']);

/** «Xabarlar» roʻyxati (T-561): botga kirgan har kim, oxirgi xabari, guruhi va teglari bilan. */
@Injectable()
export class ChatRosterService {
  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(ChatRepository) private readonly repo: ChatRepository,
    @Inject(PeopleRosterService) private readonly roster: PeopleRosterService,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
    @Inject(DebtorsService) private readonly debtors: DebtorsService,
    @Inject(NotificationHistoryService) private readonly history: NotificationHistoryService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async inbox(actor: ChatActor): Promise<ChatInbox> {
    const own = (await this.chat.ownersFor(actor)) !== null;
    const money = !own && (await this.seesMoney(actor));
    const debtors = money ? new Set(await this.debtors.owingStudentIds(DEFAULT_BRANCH_ID)) : null;
    const { people, groups } = await this.roster.list({
      teacherId: own ? actor.id : null,
      debtors,
    });
    const ids = people.flatMap((p) => p.userId ?? []);
    const since = new Date(this.clock.now().getTime() - PROBLEM_DAYS * DAY_MS);
    const [unread, lasts, problems] = await Promise.all([
      this.repo.unreadCounts(ids),
      this.repo.lastMessages(ids),
      this.history.undeliveredUsers(ids, since),
    ]);
    const sent = await this.history.statusesOf(
      [...lasts.values()].filter((m) => m.direction === 'out').map((m) => replyDedupeKey(m.id)),
    );
    const allowed = own ? TEACHER_TAGS : CHAT_TAGS.filter((x) => money || !MONEY_TAGS.has(x));
    const items = people.map((p): ChatInboxRow => {
      const id = p.userId ?? '';
      const last = lasts.get(id);
      return {
        ...p,
        tags: p.tags.filter((x) => allowed.includes(x)),
        last: last ? lastOf(last, sent.get(replyDedupeKey(last.id)) === 'sent') : null,
        unread: unread.get(id) ?? 0,
        problem: problems.has(id),
      };
    });
    return { items, groups, tags: allowed };
  }

  private async seesMoney(actor: ChatActor): Promise<boolean> {
    return (await this.permissions.forUser(actor.id, actor.role, actor.pv)).has('payment.review');
  }
}

const lastOf = (m: ChatMessageRow, delivered: boolean): ChatInboxRow['last'] => ({
  text: preview(m),
  mediaKind: m.mediaKind,
  direction: m.direction,
  delivered,
  at: m.createdAt.toISOString(),
});
