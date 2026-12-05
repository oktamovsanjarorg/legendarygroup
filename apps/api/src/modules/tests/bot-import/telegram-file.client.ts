import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppException } from '../../../common/errors/app.exception.js';
import { EnvService } from '../../../config/env.service.js';

const GetFile = z.object({
  ok: z.literal(true),
  result: z.object({ file_path: z.string().min(1), file_size: z.number().optional() }),
});

const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 20_000;

/**
 * B-04: bot yuborgan fayl Telegram'dan yuklab olinadi (bot API bilan bir xil token — bitta bot).
 * Bot faylni o'zi tashimaydi: u DB va saqlashga bog'lanmagan yupqa qatlam (03 §2).
 */
@Injectable()
export class TelegramFileClient {
  constructor(@Inject(EnvService) private readonly env: EnvService) {}

  async download(fileId: string): Promise<Buffer> {
    const base = this.env.get('TELEGRAM_API_URL').replace(/\/+$/, '');
    const token = this.env.get('TELEGRAM_BOT_TOKEN');
    try {
      const meta = GetFile.parse(
        await (
          await fetch(`${base}/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`, {
            signal: AbortSignal.timeout(TIMEOUT_MS),
          })
        ).json(),
      );
      if ((meta.result.file_size ?? 0) > MAX_BYTES) throw new Error('katta');
      const res = await fetch(`${base}/file/bot${token}/${meta.result.file_path}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(String(res.status));
      return Buffer.from(await res.arrayBuffer());
    } catch {
      throw new AppException(HttpStatus.BAD_GATEWAY, 'TELEGRAM_FILE_UNAVAILABLE');
    }
  }
}
