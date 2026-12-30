import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ChatMediaKind } from '@lg/contracts';
import { AppException } from '../../common/errors/app.exception.js';
import { TelegramFilesService } from '../telegram/index.js';
import { ChatFileService } from './chat-file.service.js';
import { ChatRepository } from './chat.repository.js';
import { type ChatActor, ChatService } from './chat.service.js';

const MIME: Record<ChatMediaKind, string> = {
  photo: 'image/jpeg',
  voice: 'audio/ogg',
  audio: 'audio/mpeg',
  video: 'video/mp4',
  document: 'application/octet-stream',
};

/**
 * ADR 0012 §6: botdan kelgan media bizda saqlanmaydi — Telegram `file_id` orqali oqim bilan
 * beriladi; ilovadan biriktirilgani (📎) — oʻz omborimizdan.
 */
@Injectable()
export class ChatMediaService {
  constructor(
    @Inject(ChatRepository) private readonly repo: ChatRepository,
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(ChatFileService) private readonly uploads: ChatFileService,
    @Inject(TelegramFilesService) private readonly telegram: TelegramFilesService,
  ) {}

  /** `owner` — oʻz yozishmasi (ota-ona/oʻquvchi); aks holda xodim scope'i tekshiriladi. */
  async open(
    id: string,
    viewer: { ownerId: string } | { staff: ChatActor },
  ): Promise<{ mime: string; data: Buffer }> {
    const m = await this.repo.findMessage(id);
    if (!m?.mediaKind) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    if ('ownerId' in viewer) {
      if (m.threadUserId !== viewer.ownerId)
        throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    } else await this.chat.visibleOwner(viewer.staff, m.threadUserId);
    if (m.fileId) {
      const f = await this.uploads.read(m.fileId);
      if (!f) throw new AppException(HttpStatus.NOT_FOUND, 'CHAT_MEDIA_UNAVAILABLE');
      return { mime: f.mime, data: f.body };
    }
    if (!m.mediaFileId) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const data = await this.telegram.download(m.mediaFileId);
    if (!data) throw new AppException(HttpStatus.NOT_FOUND, 'CHAT_MEDIA_UNAVAILABLE');
    return { mime: MIME[m.mediaKind], data };
  }
}
