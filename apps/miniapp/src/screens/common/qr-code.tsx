import { miniappMessages as t } from '@lg/i18n';
import { useEffect, useState } from 'react';

const SIZE = 220;

/** Havolaning QR kodi. Kutubxona faqat oyna ochilganda yuklanadi; yuklanmasa — havolaning oʻzi yetadi. */
export function QrCode({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void import('qrcode')
      .then((m) => m.toDataURL(url, { margin: 2, width: SIZE * 2 }))
      .then((d) => live && setSrc(d))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [url]);
  // Fon doim oq: qorongʻi mavzuda ham kamera oʻqiydi.
  return (
    <span className="grid size-[220px] shrink-0 place-items-center self-center overflow-hidden rounded-2xl bg-white">
      {src && <img src={src} alt={t.guardianInvite.qrAlt} width={SIZE} height={SIZE} />}
    </span>
  );
}
