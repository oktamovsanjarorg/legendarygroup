import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { BotBlockedList, NotificationPerson } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { EventHandlers } from '../outbox/index.js';
import { type BlockedPerson, BotBlocksRepository } from './bot-blocks.repository.js';

/**
 * Botni bloklaganlar (T-523): Telegram 403 («bot was blocked by the user» / «user is deactivated»)
 * → `users.bot_blocked_at`; keyingi muvaffaqiyatli xabar yoki /start — belgi olinadi.
 */
@Injectable()
export class BotBlocksService implements OnModuleInit {
  constructor(
    @Inject(BotBlocksRepository) private readonly repo: BotBlocksRepository,
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.events.on('TelegramChatBlocked', 'bot-blocks.mark', async (e, tx) => {
      if (!/^\d+$/.test(e.payload.chatId)) return;
      await this.repo.markBlocked(BigInt(e.payload.chatId), this.clock.now(), tx);
    });
  }

  /** Foydalanuvchi botga yozdi (/start) yoki blokdan chiqardi. */
  async reachable(telegramId: bigint): Promise<void> {
    await this.repo.clearByTelegram(telegramId);
  }

  /** Xabar yetdi — demak bloklamagan. */
  async delivered(notificationId: string): Promise<void> {
    await this.repo.clearByNotification(notificationId);
  }

  blockedAmong(userIds: string[]): Promise<Set<string>> {
    return this.repo.blockedAmong(userIds);
  }

  blockedStudentIds(studentIds: string[]): Promise<Set<string>> {
    return this.repo.blockedStudentIds(studentIds);
  }

  async list(): Promise<BotBlockedList> {
    const people = await this.repo.blockedPeople();
    const about = await this.aboutOf(people);
    return {
      total: people.length,
      items: people.map((p) => ({
        userId: p.userId,
        name: p.name,
        phone: p.phone,
        ...about(p),
        blockedAt: (p.blockedAt as Date).toISOString(),
      })),
    };
  }

  /** Kimning ota-onasi va qaysi guruh. Xodim (ota-ona ham, oʻquvchi ham emas) xaritada yoʻq. */
  async describe(userIds: string[]): Promise<Map<string, NotificationPerson>> {
    const people = await this.repo.peopleByIds(userIds);
    const about = await this.aboutOf(people);
    const out = new Map<string, NotificationPerson>();
    for (const p of people) if (!out.has(p.userId)) out.set(p.userId, about(p));
    return out;
  }

  private async aboutOf(people: BlockedPerson[]) {
    const ids = [...new Set(people.flatMap((p) => p.studentIds))];
    const [names, groups] = await Promise.all([
      this.repo.studentNames(ids),
      this.repo.groupNames(ids, this.clock.today()),
    ]);
    return (p: BlockedPerson): NotificationPerson => ({
      kind: p.kind,
      studentNames: p.kind === 'guardian' ? p.studentIds.flatMap((i) => names.get(i) ?? []) : [],
      studentIds: p.studentIds,
      groups: [...new Set(p.studentIds.flatMap((i) => groups.get(i) ?? []))],
    });
  }

  async count(): Promise<number> {
    return (await this.repo.blockedPeople()).filter((p) => p.kind === 'guardian').length;
  }
}
