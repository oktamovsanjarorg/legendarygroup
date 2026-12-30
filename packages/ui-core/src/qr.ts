export interface QrShape {
  /** Bir tomondagi katakchalar soni (chetki oq hoshiyasiz). */
  size: number;
  /** Qora katakchalar — bitta SVG `path`. */
  path: string;
}

/**
 * Havola → QR shakli. Rasm emas, SVG: kattalashtirilganda ham aniq. Kutubxona faqat QR
 * koʻringanda yuklanadi — ilova ochilishini sekinlashtirmaydi.
 */
export async function qrShape(text: string): Promise<QrShape> {
  const { default: QRCode } = await import('qrcode');
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;
  let path = '';
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      if (!data[y * size + x]) continue;
      let end = x + 1;
      while (end < size && data[y * size + end]) end += 1;
      path += `M${x} ${y}h${end - x}v1h${x - end}z`;
      x = end;
    }
  return { size, path };
}

/** Skaner QR'ni taniydigan oq hoshiya — standart boʻyicha 4 katakcha. */
export const QR_QUIET = 4;
