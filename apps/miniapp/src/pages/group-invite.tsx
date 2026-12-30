import { formatDateShort, miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import {
  BottomSheet,
  ListItem,
  PrimaryButton,
  Section,
  SectionTitle,
  ToneIcon,
  useHaptic,
} from '@lg/ui-tg';
import { LinkIcon, QrCode, RefreshCw, Unlink } from 'lucide-react';
import { useState } from 'react';
import { useChangeGroupInvite, useGroupInvite, useShareLink } from '../data/invites.js';
import { InvitePanel } from '../screens/common/invite-panel.js';
import { ConfirmSheet } from '../screens/staff/kit.js';
import { PrintRow } from './invite.js';

const c = t.invites;
type Change = 'replace' | 'disable';

/** Almashtirish va oʻchirish — chop etilgan QR ham oʻladi, shuning uchun soʻraladi. */
function LinkControls({ busy, onChange }: { busy: boolean; onChange: (x: Change) => void }) {
  const [ask, setAsk] = useState<Change | null>(null);
  return (
    <div className="flex flex-col gap-2">
      {/* Kompyuterda «Chop etish» yonida turadi — sarlavhalari bir chiziqda. */}
      <div className="hidden desk:block">
        <SectionTitle>{c.link}</SectionTitle>
      </div>
      <Section>
        <ListItem
          before={<ToneIcon icon={RefreshCw} tone="amber" />}
          title={c.replace}
          disabled={busy}
          onClick={() => setAsk('replace')}
        />
        <ListItem
          before={<ToneIcon icon={Unlink} tone="red" />}
          title={c.disable}
          disabled={busy}
          onClick={() => setAsk('disable')}
        />
      </Section>
      {ask && (
        <ConfirmSheet
          open
          danger
          title={ask === 'replace' ? c.replaceAsk : c.disableAsk}
          action={c[ask]}
          onClose={() => setAsk(null)}
          onConfirm={() => onChange(ask)}
        />
      )}
    </div>
  );
}

const Off = ({ busy, onOpen }: { busy: boolean; onOpen: () => void }) => (
  <div className="flex flex-col items-center gap-4 py-6 text-center">
    <LinkIcon className="size-10 text-text-muted" aria-hidden />
    <p className="text-base text-text">{c.groupOff}</p>
    <PrimaryButton onClick={onOpen} disabled={busy}>
      {c.groupOpen}
    </PrimaryButton>
  </div>
);

const Prints = ({ groupId }: { groupId: string }) => (
  <Section title={c.sheets} footer={c.sheetsHint}>
    {(['group', 'student', 'guardian'] as const).map((kind) => (
      <PrintRow
        key={kind}
        title={c.sheet[kind]}
        hint={c.sheetHint[kind]}
        body={{ groupId, kind }}
      />
    ))}
  </Section>
);

/** Ishlab turgan (yoki tayyorlanayotgan) havola. */
function GroupLink({ name, invite }: { name: string; invite: ReturnType<typeof useGroupInvite> }) {
  const share = useShareLink();
  const { data } = invite;
  const until = data?.expiresAt ? formatDateShort(new Date(data.expiresAt)) : null;
  return (
    <InvitePanel
      name={name}
      url={data?.url ?? null}
      error={!data && invite.isError ? errorText(invite.error) : null}
      onRetry={() => void invite.refetch()}
      scan={c.scan.group}
      note={until ? c.groupUntil.replace('{date}', until) : ''}
      rule={c.groupRule}
      onSend={(url) => share(url, c.share.group.replace('{name}', name))}
    />
  );
}

/** Guruh havolasi (T-558): butun sinfga bitta QR; almashtirish, oʻchirish, chop etish. */
export function GroupInviteSheet(p: { id: string; name: string; onClose: () => void }) {
  const invite = useGroupInvite(p.id);
  const change = useChangeGroupInvite(p.id);
  const haptic = useHaptic();
  const run = (kind: Change | 'open') =>
    change.mutate(kind, { onSuccess: () => haptic.success(), onError: () => haptic.error() });
  const status = invite.data?.status;
  return (
    <BottomSheet cards wide label={c.group} onClose={p.onClose}>
      <h2 className="px-1 text-center text-lg font-bold text-balance break-words text-text">
        {p.name}
      </h2>
      {change.isError && (
        <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {errorText(change.error)}
        </p>
      )}
      {status === 'off' ? (
        <Off busy={change.isPending} onOpen={() => run('open')} />
      ) : (
        <GroupLink name={p.name} invite={invite} />
      )}
      {status === 'active' && (
        <div className="flex flex-col gap-3 desk:grid desk:grid-cols-2 desk:items-start desk:gap-4">
          <Prints groupId={p.id} />
          <LinkControls busy={change.isPending} onChange={run} />
        </div>
      )}
    </BottomSheet>
  );
}

/** Guruh sahifasidagi «QR» tugmasi va uning oynasi — ustoz va xodim sahifasida bir xil. */
export function useGroupInviteAction(id: string, name: string) {
  const [open, setOpen] = useState(false);
  return {
    action: { key: 'invite', label: c.groupAction, icon: QrCode, onClick: () => setOpen(true) },
    sheet: open && <GroupInviteSheet id={id} name={name} onClose={() => setOpen(false)} />,
  };
}
