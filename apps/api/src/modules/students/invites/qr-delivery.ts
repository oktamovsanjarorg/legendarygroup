import { inviteSheetMessages as m } from '@lg/i18n';
import { uuidv7 } from 'uuidv7';
import type { AuditContext } from '../../../common/audit/audit.service.js';
import type { FilesService } from '../../files/index.js';
import type { NotificationsService } from '../../notifications/index.js';

export interface QrFile {
  body: Buffer;
  /** `image` — bitta QR (rasm), `document` — qirqib tarqatiladigan kartalar (PDF). */
  type: 'image' | 'document';
  fileName: string;
  /** Fayl tagidagi yozuv: birinchi qatori — sarlavha. */
  caption: string;
}

/** Fayl nomida yoʻl va tizim belgilari boʻlmasin. */
const safeName = (name: string): string =>
  name
    .replace(/[\\/:*?"<>|\s]+/g, ' ')
    .trim()
    .slice(0, 80);

export const posterFile = (body: Buffer, caption: string): QrFile => ({
  body,
  type: 'image',
  fileName: 'qr.png',
  caption,
});

export const cardsFile = (body: Buffer, group: string, count: number): QrFile => ({
  body,
  type: 'document',
  fileName: `${safeName(group)}, ${m.cardsFileName}.pdf`,
  caption: m.cards.replace('{name}', group).replace('{n}', String(count)),
});

/** Soʻragan xodimning bot chatiga bitta xabar: fayl va tagida yozuv. */
export async function sendQrFile(
  deps: { files: FilesService; notifications: NotificationsService },
  to: { ctx: AuditContext; userId: string },
  file: QrFile,
): Promise<void> {
  const stored = await deps.files.ingest(
    file.body,
    {
      purpose: 'report_export',
      declaredMime: file.type === 'image' ? 'image/png' : 'application/pdf',
      uploadedBy: to.userId,
    },
    to.ctx,
  );
  const [title, ...rest] = file.caption.split('\n');
  await deps.notifications.notify({
    userId: to.userId,
    type: 'report_file',
    dedupeKey: `qr-file-${uuidv7()}`,
    payload: {
      title,
      body: rest.join('\n'),
      caption: file.caption,
      fileId: stored.id,
      fileName: file.fileName,
      fileType: file.type,
    },
  });
}
