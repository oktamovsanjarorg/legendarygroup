import { Inject, Injectable } from '@nestjs/common';
import { EnvService } from '../../config/env.service.js';

const TIMEOUT_MS = 30_000;

/** Botga yuborilgan fayl Telegram serveridan `file_id` boʻyicha (Bot API `getFile` — 20 MB gacha). */
@Injectable()
export class TelegramFilesService {
  private readonly api: string;
  private readonly files: string;

  constructor(@Inject(EnvService) env: EnvService) {
    const base = env.get('TELEGRAM_API_URL');
    const token = env.get('TELEGRAM_BOT_TOKEN');
    this.api = `${base}/bot${token}`;
    this.files = `${base}/file/bot${token}`;
  }

  /** Fayl eskirgan, juda katta yoki Telegram javob bermadi — `null` (URL'da token bor: xato matni chiqmaydi). */
  async download(fileId: string): Promise<Buffer | null> {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const meta = await fetch(`${this.api}/getFile?file_id=${encodeURIComponent(fileId)}`, {
      signal,
    })
      .then((r) => r.json() as Promise<{ ok: boolean; result?: { file_path?: string } }>)
      .catch(() => null);
    const path = meta?.ok ? meta.result?.file_path : undefined;
    if (!path) return null;
    const res = await fetch(`${this.files}/${path}`, { signal }).catch(() => null);
    return res?.ok ? Buffer.from(await res.arrayBuffer()) : null;
  }
}
