import { miniappMessages as t } from '@lg/i18n';
import { InlineButton, QrCode } from '@lg/ui-tg';
import { Check, Copy, Send } from 'lucide-react';
import { useState } from 'react';

const c = t.invites;

export interface InvitePanelProps {
  /** Havola egasi — QR kattalashganda tepada, ekran oʻquvchisiga ham. */
  name: string;
  /** `null` — tayyorlanmoqda (yoki `error`). */
  url: string | null;
  error?: string | null;
  onRetry?: (() => void) | undefined;
  /** Kim kamerasini tutadi va havola qancha ishlaydi. */
  scan: string;
  note?: string;
  /** Skanerlagandan keyin nima boʻladi (oʻzi ulanadimi, tasdiq kerakmi). */
  rule?: string | undefined;
  onSend: (url: string) => void;
}

function CopyButton({ url }: { url: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'manual'>('idle');
  const run = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState('done');
      setTimeout(() => setState('idle'), 2000);
    } catch {
      // Baʼzi telefonlarda bufer yopiq — havolani qoʻlda belgilab olsa boʻladi
      setState('manual');
    }
  };
  if (state === 'manual')
    return (
      <code className="min-w-0 rounded-[14px] bg-bg p-3 text-sm [overflow-wrap:anywhere] text-text select-all">
        {url}
      </code>
    );
  const Icon = state === 'done' ? Check : Copy;
  return (
    <button
      type="button"
      onClick={() => void run()}
      className="flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-[14px] bg-primary/12 px-2 text-base font-semibold text-link hover:bg-primary/20 active:opacity-70"
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span aria-live="polite">{state === 'done' ? c.copied : c.copy}</span>
    </button>
  );
}

/**
 * Havola bor joyda QR ham bor (T-558): QR (bosilsa — kattalashadi), kim skanerlashi va muddati,
 * «Yuborish» va «Nusxa olish». Hamma taklif oynalari shu panelni ishlatadi. Joy keng boʻlsa
 * (kompyuter) yozuv va tugmalar QR yoniga chiqadi, telefonda ostida turadi.
 */
export function InvitePanel({ url, ...p }: InvitePanelProps) {
  if (p.error)
    return (
      <div className="flex flex-col items-center gap-1 py-6">
        <p role="alert" className="w-full rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.error}
        </p>
        {p.onRetry && <InlineButton onClick={p.onRetry}>{c.retry}</InlineButton>}
      </div>
    );
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
      <div className="flex w-[232px] max-w-full">
        {url ? (
          <QrCode
            value={url}
            label={c.qr.replace('{name}', p.name)}
            title={p.name}
            closeLabel={c.zoomClose}
            failedText={c.qrFailed}
          />
        ) : (
          <div
            role="status"
            aria-label={c.wait}
            className="mx-auto aspect-square w-full max-w-[232px] animate-pulse rounded-[18px] bg-bg"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-3">
        <p className="text-center text-[15px] leading-snug text-balance text-text-muted">
          {p.scan}
          {p.note && ` ${p.note}`}
        </p>
        {p.rule && (
          <p className="px-2 text-center text-sm text-balance text-text-muted">{p.rule}</p>
        )}
        <div className={`grid grid-cols-2 gap-2.5 ${url ? '' : 'invisible'}`}>
          <button
            type="button"
            onClick={() => url && p.onSend(url)}
            className="flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-[14px] bg-primary px-2 text-base font-semibold text-primary-text hover:bg-primary/90 active:opacity-80"
          >
            <Send className="size-5 shrink-0" aria-hidden />
            {c.send}
          </button>
          {url && <CopyButton key={url} url={url} />}
        </div>
      </div>
    </div>
  );
}
