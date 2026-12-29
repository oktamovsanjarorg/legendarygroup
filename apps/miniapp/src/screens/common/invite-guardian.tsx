import { miniappMessages as t } from '@lg/i18n';
import { ActionSheet, CopyField, ListItem, Section } from '@lg/ui-tg';
import { Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { QrCode } from './qr-code.js';

const c = t.guardianInvite;

/**
 * T-222: «Ota-onani taklif qilish» — havola yaratiladi va Telegram ulashish oynasi ochiladi;
 * yaratilgan havola pastda nusxa olish uchun koʻrinadi.
 */
export function InviteGuardian(p: {
  title?: string;
  hint: string;
  busy: boolean;
  url: string | null;
  onInvite: () => void;
  /** Tugma matni (oʻquvchi profilida — «Ota-onamni ulash», T-265). */
  action?: string;
  /** Tugmadan oldingi qatorlar (T-265: ulangan ota-onalar). */
  children?: ReactNode;
}) {
  return (
    <>
      <Section title={p.title} footer={p.hint}>
        {p.children}
        <ListItem
          before={<Send className="size-5 text-link" aria-hidden />}
          title={<span className="text-link">{p.action ?? c.title}</span>}
          onClick={p.busy ? undefined : p.onInvite}
        />
      </Section>
      {p.url && (
        <CopyField value={p.url} caption={c.link} copyLabel={c.copy} copiedLabel={c.copied} />
      )}
    </>
  );
}

const h = t.studentHome;

/**
 * «Taklif» va «Ulash» (T-552, T-566): avval havola va muddati, keyin yuborish. Oʻquvchining oʻz
 * profilida (T-564) QR ham bor — ota-onasi yonida boʻlsa, telefonini toʻgʻrilaydi.
 */
export function InviteSheet(p: {
  /** Kimning ota-onasi: roʻyxatdan ochilganda adashilmasin; oʻquvchining oʻzida — yoʻq. */
  name?: string;
  hint?: string;
  qr?: boolean;
  url: string | null;
  error: string | null;
  onShare: (url: string) => void;
  onClose: () => void;
}) {
  const { url } = p;
  return (
    <ActionSheet
      open
      title={h.inviteTitle}
      cancelLabel={t.studentCard.cancel}
      onClose={p.onClose}
      actions={url ? [{ label: h.inviteShare, onSelect: () => p.onShare(url) }] : []}
    >
      <div className="flex flex-col gap-3 px-4 pb-4">
        {p.name && <p className="text-base font-semibold break-words text-text">{p.name}</p>}
        <p className="text-sm text-text">{p.hint ?? c.staffHint}</p>
        {p.error && (
          <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
            {p.error}
          </p>
        )}
        {url && p.qr && <QrCode url={url} />}
        {url && (
          <div className="overflow-hidden rounded-xl border border-border">
            <CopyField value={url} caption={c.link} copyLabel={c.copy} copiedLabel={c.copied} />
          </div>
        )}
        {!url && !p.error && (
          <p role="status" className="text-sm text-text-muted">
            {h.inviteWait}
          </p>
        )}
      </div>
    </ActionSheet>
  );
}
