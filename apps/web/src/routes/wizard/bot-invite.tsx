import { LoadingState } from '@lg/ui-web';
import { LinkQr } from '../../components/link-qr.js';

/** Ota-onalar uchun bot havolasi va QR (T-117) — `GET /settings/public` dagi `botUrl`. */
export function BotInvite({ url }: { url: string | null }) {
  if (!url) return <LoadingState rows={2} />;
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-4">
      <LinkQr url={url} />
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="font-mono text-sm text-primary underline"
      >
        {url}
      </a>
    </div>
  );
}
