import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ChatMediaKind } from '@lg/contracts';
import { AppException } from '../../common/errors/app.exception.js';
import { EnvService } from '../../config/env.service.js';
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

/** Bot API `getFile` — 20 MB gacha. */
const TIMEOUT_MS = 30_000;

/**
 * ADR 0012 §6: botdan kelgan media bizda saqlanmaydi — Telegram `file_id` orqali oqim bilan
 * beriladi; ilovadan biriktirilgani (📎) — oʻz omborimizdan.
 */
@Injectable()
export class ChatMediaService {
  private readonly api: string;
  private readonly files: string;

  constructor(
    @Inject(ChatRepository) private readonly repo: ChatRepository,
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(ChatFileService) private readonly uploads: ChatFileService,
    @Inject(EnvService) env: EnvService,
  ) {
    const base = env.get('TELEGRAM_API_URL');
    const token = env.get('TELEGRAM_BOT_TOKEN');
    this.api = `${base}/bot${token}`;
    this.files = `${base}/file/bot${token}`;
  }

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
    const data = await this.download(m.mediaFileId);
    return { mime: MIME[m.mediaKind], data };
  }

  private async download(fileId: string): Promise<Buffer> {
    const meta = await fetch(`${this.api}/getFile?file_id=${encodeURIComponent(fileId)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
      .then((r) => r.json() as Promise<{ ok: boolean; result?: { file_path?: string } }>)
      .catch(() => null);
    const path = meta?.ok ? meta.result?.file_path : undefined;
    if (!path) throw new AppException(HttpStatus.NOT_FOUND, 'CHAT_MEDIA_UNAVAILABLE');
    const res = await fetch(`${this.files}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new AppException(HttpStatus.NOT_FOUND, 'CHAT_MEDIA_UNAVAILABLE');
    return Buffer.from(await res.arrayBuffer());
  }
}
