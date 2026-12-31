import { QR_QUIET, qrShape, type QrShape } from '@lg/ui-core';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSheetBack } from './sheet-back.js';

function useQr(value: string) {
  const [state, setState] = useState<{ value: string; shape: QrShape | null } | null>(null);
  useEffect(() => {
    let live = true;
    qrShape(value).then(
      (shape) => live && setState({ value, shape }),
      () => live && setState({ value, shape: null }),
    );
    return () => {
      live = false;
    };
  }, [value]);
  // Havola almashganda eski QR bir lahza ham koʻrinmasin
  return state?.value === value ? state : null;
}

/** Qora-oq — mavzuga bogʻliq emas: kamera rangli yoki teskari QR'ni yomon oʻqiydi. */
function QrImage({ shape, label }: { shape: QrShape; label: string }) {
  const side = shape.size + QR_QUIET * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-QR_QUIET} ${-QR_QUIET} ${side} ${side}`}
      shapeRendering="crispEdges"
      className="block h-auto w-full"
    >
      <rect x={-QR_QUIET} y={-QR_QUIET} width={side} height={side} fill="#fff" />
      <path d={shape.path} fill="#000" />
    </svg>
  );
}

interface QrCodeProps {
  value: string;
  /** Ekran oʻquvchisi uchun: kimning QR'i. */
  label: string;
  /** Kattalashtirilganda tepada: ism yoki guruh. */
  title: string;
  closeLabel: string;
  /** QR chizilmadi (internet uzildi) — havola tugmalari baribir ishlaydi. */
  failedText: string;
  /** Sinfga koʻrsatiladigan katta QR (standart — oyna ichidagi kichigi). */
  large?: boolean;
}

/** Havolaning QR'i; bosilsa — butun ekranga (uzoqdan, sinfga koʻrsatish uchun). */
export function QrCode({ value, label, title, closeLabel, failedText, large }: QrCodeProps) {
  const qr = useQr(value);
  const [full, setFull] = useState(false);
  const box = `mx-auto w-full ${large ? 'max-w-none' : 'max-w-[232px]'} overflow-hidden rounded-[18px] bg-white`;
  if (!qr) return <div className={`${box} aspect-square animate-pulse`} aria-hidden />;
  if (!qr.shape)
    return (
      <p role="alert" className="py-6 text-center text-sm text-text-muted">
        {failedText}
      </p>
    );
  return (
    <>
      <button type="button" onClick={() => setFull(true)} className={`${box} cursor-zoom-in`}>
        <QrImage shape={qr.shape} label={label} />
      </button>
      {full && (
        <QrFull shape={qr.shape} {...{ label, title, closeLabel }} onClose={() => setFull(false)} />
      )}
    </>
  );
}

function QrFull(p: {
  shape: QrShape;
  label: string;
  title: string;
  closeLabel: string;
  onClose: () => void;
}) {
  const { onClose } = p;
  useSheetBack(onClose);
  useEffect(() => {
    // Esc faqat shu qatlamni yopadi, ostidagi oynani emas
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={p.title}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-white px-3"
      onClick={onClose}
    >
      <p className="max-w-full px-4 text-center text-xl font-bold break-words text-black">
        {p.title}
      </p>
      <div style={{ width: 'min(100%, calc(100dvh - 220px))' }}>
        <QrImage shape={p.shape} label={p.label} />
      </div>
      <button
        type="button"
        onClick={onClose}
        className="flex min-h-12 items-center gap-2 rounded-xl px-5 text-base font-semibold text-black hover:bg-black/5 active:opacity-60"
      >
        <X className="size-5" aria-hidden />
        {p.closeLabel}
      </button>
    </div>
  );
}
