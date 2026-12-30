import { webMessages as t } from '@lg/i18n';
import { QR_QUIET, qrShape, type QrShape } from '@lg/ui-core';
import { useEffect, useState } from 'react';

/** Havolaning QR'i (T-558): havola koʻrsatilgan har joyda yonida turadi. Doim qora-oq. */
export function LinkQr({ url }: { url: string }) {
  const [shape, setShape] = useState<QrShape | null>(null);
  useEffect(() => {
    let live = true;
    setShape(null);
    // QR chizilmasa ham havolaning oʻzi yonida turadi
    qrShape(url).then(
      (s) => live && setShape(s),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [url]);
  if (!shape) return null;
  const side = shape.size + QR_QUIET * 2;
  return (
    <svg
      role="img"
      aria-label={t.qr.alt}
      viewBox={`${-QR_QUIET} ${-QR_QUIET} ${side} ${side}`}
      shapeRendering="crispEdges"
      className="size-48 shrink-0 rounded-lg border border-border bg-white"
    >
      <path d={shape.path} fill="#000" />
    </svg>
  );
}
