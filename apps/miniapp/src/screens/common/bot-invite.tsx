import { miniappMessages as t } from '@lg/i18n';
import { useShareLink } from '../../data/invites.js';
import { InvitePanel } from './invite-panel.js';

const c = t.invites;

/** Xodim yoki umumiy bot havolasi: muddati yoʻq, kimligini telefon raqami hal qiladi (Q-98). */
export function BotInvite(p: { url: string; name: string; kind: 'staff' | 'bot' }) {
  const share = useShareLink();
  return (
    <InvitePanel
      name={p.name}
      url={p.url}
      scan={c.scan[p.kind]}
      onSend={(url) => share(url, c.share[p.kind])}
    />
  );
}
