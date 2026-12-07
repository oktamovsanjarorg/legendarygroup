import { Inject, Injectable } from '@nestjs/common';
import type { FileLinkResponse } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import type { Redis } from 'ioredis';
import { randomBytes } from 'node:crypto';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { REDIS_TOKEN } from '../../common/redis/redis.tokens.js';
import { EnvService } from '../../config/env.service.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';

/** Havola umri: yuklab olish oynasi ochilib, foydalanuvchi «Saqlash»ni bosishiga yetarli. */
export const LINK_TTL_S = 10 * 60;
const KEY = (token: string) => `downloads:dl:${token}`;
/** 24 bayt → 32 belgili base64url. */
export const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;

/** Yetkaziladigan fayl (natijalar, MS-29 va boshqalar). */
export interface DownloadableFile {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}

interface Entry {
  fileId: string;
  name: string;
  mime: string;
}

/**
 * Bir martalik bo'lmagan, lekin qisqa muddatli yuklab olish havolasi (T-213/T-215, ADR 0011):
 * Telegram `downloadFile` faylni o'zi (cookie'siz) yuklaydi — token kalit vazifasini bajaradi.
 */
@Injectable()
export class DownloadLinksService {
  constructor(
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(REDIS_TOKEN) private readonly redis: Redis,
    @Inject(EnvService) private readonly env: EnvService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async create(
    user: RequestUser,
    file: DownloadableFile,
    ctx: AuditContext,
  ): Promise<FileLinkResponse> {
    const stored = await this.files.ingest(
      file.buffer,
      { purpose: 'report_export', declaredMime: file.mimeType, uploadedBy: user.id },
      ctx,
    );
    const token = randomBytes(24).toString('base64url');
    const entry: Entry = { fileId: stored.id, name: file.filename, mime: file.mimeType };
    await this.redis.set(KEY(token), JSON.stringify(entry), 'EX', LINK_TTL_S);
    const expiresAt = new Date(this.clock.now().getTime() + LINK_TTL_S * 1000).toISOString();
    return {
      url: `${this.env.get('PUBLIC_APP_URL')}/api/downloads/${token}`,
      fileName: file.filename,
      expiresAt,
    };
  }

  /** Token → fayl; muddati o'tgan yoki noto'g'ri — `null`. */
  async open(token: string): Promise<{ body: Buffer; name: string; mime: string } | null> {
    if (!TOKEN_RE.test(token)) return null;
    const raw = await this.redis.get(KEY(token));
    if (!raw) return null;
    const entry = JSON.parse(raw) as Entry;
    const stored = await this.files.readForDelivery(entry.fileId);
    return stored ? { body: stored.body, name: entry.name, mime: entry.mime } : null;
  }
}
