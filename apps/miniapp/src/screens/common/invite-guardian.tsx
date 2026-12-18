import { miniappMessages as t } from '@lg/i18n';
import { CopyField, ListItem, Section } from '@lg/ui-tg';
import { Send } from 'lucide-react';
import type { ReactNode } from 'react';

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
