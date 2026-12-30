/** `payload` dan xabar qismlarini ajratish (rich, nusxa, izohli fayl). */

/** Rich Message bildirishnomasi: `rich` — `InputRichMessage`, fayllar `attach://f<i>` (T-213). */
export interface RichPayload {
  rich: Record<string, unknown>;
  files: { fileId: string; fileName: string }[];
}

/** ADR 0012: `payload.copy` — Telegram'dagi asl xabar (rasm/ovoz) nusxasi kartadan keyin. */
export function copyOf(
  p: Record<string, unknown>,
): { from_chat_id: string; message_id: number } | null {
  const c = p.copy as { fromChatId?: unknown; messageId?: unknown } | undefined;
  return c && typeof c.fromChatId === 'string' && typeof c.messageId === 'number'
    ? { from_chat_id: c.fromChatId, message_id: c.messageId }
    : null;
}

/** `payload.caption` — matn alohida yuborilmaydi: fayl tagidagi yozuv bilan bitta xabar. */
export function captionedFile(p: Record<string, unknown>) {
  if (typeof p.fileId !== 'string' || typeof p.caption !== 'string') return null;
  return {
    method: p.fileType === 'image' ? ('sendPhoto' as const) : ('sendDocument' as const),
    payload: { caption: p.caption },
    file: { id: p.fileId, name: String(p.fileName ?? 'fayl') },
  };
}

export const isRich = (p: Record<string, unknown>): p is Record<string, unknown> & RichPayload =>
  typeof p.rich === 'object' && p.rich !== null && Array.isArray(p.files);
