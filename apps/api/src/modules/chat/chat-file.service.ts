import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ChatSendRequest } from '@lg/contracts';
import { chatMessages as t } from '@lg/i18n';
import { AppException } from '../../common/errors/app.exception.js';
import { FilesService } from '../files/index.js';
import type { ChatContent } from './chat-content.js';

/** 📎 — ilovadan yuklangan rasm yoki PDF (T-561). Faqat yozuvchining oʻzi yuklagan fayl. */
@Injectable()
export class ChatFileService {
  constructor(@Inject(FilesService) private readonly files: FilesService) {}

  async contentOf(userId: string, body: ChatSendRequest): Promise<ChatContent> {
    if (!body.fileId) return { text: body.text, media: null };
    const f = await this.files.ownership(body.fileId);
    if (!f || f.purpose !== 'chat' || f.uploadedBy !== userId)
      throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR');
    const kind = f.mime.startsWith('image/') ? 'photo' : 'document';
    return {
      text: body.text,
      media: null,
      file: { id: body.fileId, name: body.fileName ?? t.fileName[kind], kind },
    };
  }

  /** Yozishma scope'i chaqiruvchida tekshirilgan. */
  read(fileId: string) {
    return this.files.readForDelivery(fileId);
  }
}
