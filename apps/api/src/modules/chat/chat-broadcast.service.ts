import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ChatSendManyRequest, ChatSendManyResult } from '@lg/contracts';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { AppException } from '../../common/errors/app.exception.js';
import { PeopleDirectoryService } from '../students/index.js';
import { type ChatActor, ChatService } from './chat.service.js';

/**
 * «Bir nechtasini tanlash» (T-561): har biriga alohida xabar, har biri oʻz yozishmasida.
 * Umumiy xabar savolga javob emas: «javob kutilmoqda» oʻzgarmaydi (BR-47).
 */
@Injectable()
export class ChatBroadcastService {
  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(PeopleDirectoryService) private readonly people: PeopleDirectoryService,
  ) {}

  async send(
    ctx: AuditContext,
    actor: ChatActor,
    body: ChatSendManyRequest,
    channel: 'app' | 'web',
  ): Promise<ChatSendManyResult> {
    const ids = [...new Set(body.userIds)];
    const owners = await this.chat.ownersFor(actor);
    const allowed = owners && new Set(owners);
    const cards = await this.people.describe(ids);
    // Bittasi begona boʻlsa ham — hech kimga yuborilmaydi (yarmi ketgan holat qolmasin).
    if (ids.some((id) => !cards.has(id) || (allowed && !allowed.has(id))))
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const live = [...cards.values()].filter((c) => c.reachable && !c.blocked);
    for (const owner of live)
      await this.chat.deliver({
        ctx,
        actor,
        owner,
        content: { text: body.text, media: null },
        channel,
        key: body.key,
        waiting: 'keep',
      });
    return { sent: live.length, missed: ids.length - live.length };
  }
}
