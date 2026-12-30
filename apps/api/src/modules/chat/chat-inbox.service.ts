import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { BotChatInboxRequest, BotChatInboxResult, RoleCode } from '@lg/contracts';
import { SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { AppException } from '../../common/errors/app.exception.js';
import { NotificationHistoryService } from '../notifications/index.js';
import { StaffDirectoryService } from '../rbac/index.js';
import { PeopleDirectoryService } from '../students/index.js';
import type { ChatContent } from './chat-content.js';
import { ChatService } from './chat.service.js';

/** Xodim rollari — kuchlisi birinchi (ruxsatlar shu rol bilan hisoblanadi). */
const STAFF: readonly RoleCode[] = ['director', 'admin', 'teacher'];

/**
 * ADR 0012 §2–3: botga kelgan xabar. Ota-ona/oʻquvchi — yozishmaga; xodim — faqat kartaga
 * Reply boʻlsa javob. Qolgani `skip` (bot avvalgi yoʻriqnomani beradi).
 */
@Injectable()
export class ChatInboxService {
  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(PeopleDirectoryService) private readonly people: PeopleDirectoryService,
    @Inject(NotificationHistoryService) private readonly history: NotificationHistoryService,
  ) {}

  async fromBot(b: BotChatInboxRequest): Promise<BotChatInboxResult> {
    const user = await this.staff.byTelegram(b.telegramId);
    if (!user) return { status: 'skip' };
    const content = contentOf(b);
    const staffRole = STAFF.find((r) => user.roles.includes(r));
    if (staffRole) {
      const ownerId = b.replyTo ? await this.cardOwner(b.telegramId, b.replyTo) : null;
      if (!ownerId) return { status: 'skip' };
      if (b.unsupported) return { status: 'unsupported' };
      return this.staffReply({ id: user.id, role: staffRole, pv: user.pv }, ownerId, content);
    }
    return this.fromOwner(user.id, b, content);
  }

  /** Ota-ona/oʻquvchi yozdi: yozishmaga, «yetkazildi» va chek eslatmasi (Q-140). */
  private async fromOwner(
    userId: string,
    b: BotChatInboxRequest,
    content: ChatContent,
  ): Promise<BotChatInboxResult> {
    const owner = (await this.people.describe([userId])).get(userId);
    if (!owner) return { status: 'skip' };
    if (b.unsupported) return { status: 'unsupported' };
    if (!content.text?.trim() && !content.media) return { status: 'skip' };
    const r = await this.chat.receive(owner, content, 'bot');
    const receiptHint = owner.role === 'guardian' && content.media?.kind === 'photo';
    return { status: r.ack ? 'ack' : 'ok', ...(receiptHint ? { receiptHint } : {}) };
  }

  /** Reply qilingan xabar — shu xodimga yuborilgan karta boʻlsa, suhbat egasi. */
  private async cardOwner(chatId: bigint, replyTo: bigint): Promise<string | null> {
    const card = await this.history.findByTelegramMessage(
      chatId.toString(),
      replyTo,
      'chat_message',
    );
    const ownerId = card?.payload.ownerId;
    return typeof ownerId === 'string' ? ownerId : null;
  }

  private async staffReply(
    actor: { id: string; role: RoleCode; pv: number },
    ownerId: string,
    content: ChatContent,
  ): Promise<BotChatInboxResult> {
    const ctx = { ...SYSTEM_ACTOR, actorId: actor.id, actorRole: actor.role };
    try {
      await this.chat.reply({ ctx, actor, ownerId, content, channel: 'bot' });
    } catch (err) {
      const status = err instanceof AppException ? err.getStatus() : null;
      if (status === HttpStatus.CONFLICT) return { status: 'unreachable' };
      if (status === HttpStatus.NOT_FOUND) return { status: 'gone' };
      throw err;
    }
    const name = (await this.people.describe([ownerId])).get(ownerId)?.name;
    return { status: 'sent', ...(name ? { name } : {}) };
  }
}

function contentOf(b: BotChatInboxRequest): ChatContent {
  return {
    text: b.text ?? null,
    media: b.media ?? null,
    telegram: { chatId: b.telegramId, messageId: b.messageId },
  };
}
