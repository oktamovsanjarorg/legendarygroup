import type { StudentJoinRequestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ActionSheet, QrCode, useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useChangeGroupInvite, useGroupInvite } from '../data/invites.js';
import { useJoinRequests } from '../data/staff-joins.js';
import { useGroups } from '../data/staff-org.js';
import { LIVE_MS, useParentConnect } from '../data/staff-parentless.js';
import { JoinMonthView } from '../screens/staff/join-requests.js';
import { ParentConnectView } from '../screens/staff/parent-connect.js';
import { ErrorNotice } from './notice.js';
import { useJoinGroup } from './staff-joins.js';

const c = t.parentConnect;
const BOX =
  'mx-auto grid aspect-square w-full max-w-[292px] place-items-center rounded-[18px] bg-bg';

/** Guruhning mavjud umumiy havolasi QR boʻlib; oʻchirilgan boʻlsa — qayta ochish tugmasi. */
function GroupQr({ id, name }: { id: string; name: string }) {
  const invite = useGroupInvite(id);
  const change = useChangeGroupInvite(id);
  const url = invite.data?.url;
  if (url)
    return (
      <div className="mx-auto w-full max-w-[292px]">
        <QrCode
          large
          value={url}
          label={t.invites.qr.replace('{name}', name)}
          title={name}
          closeLabel={t.invites.zoomClose}
          failedText={t.invites.qrFailed}
        />
      </div>
    );
  const off = invite.data?.status === 'off';
  const failed = invite.error ?? change.error;
  if (!off && !failed)
    return <div role="status" aria-label={t.invites.wait} className={`${BOX} animate-pulse`} />;
  return (
    <div className={`${BOX} content-center gap-3 p-5 text-center text-base text-text`}>
      <p role="alert">{failed ? errorText(failed) : t.invites.groupOff}</p>
      <button
        type="button"
        disabled={change.isPending}
        onClick={() => (off ? change.mutate('open') : void invite.refetch())}
        className="min-h-12 rounded-[14px] bg-primary px-5 font-semibold text-primary-text disabled:opacity-50"
      >
        {off ? t.invites.groupOpen : t.invites.retry}
      </button>
    </div>
  );
}

function WhoSheet(p: {
  req: StudentJoinRequestItem;
  onClose: () => void;
  onLink: (studentId: string) => void;
  onAdd: () => void;
  onReject: () => void;
}) {
  const act = (run: () => void) => () => {
    p.onClose();
    run();
  };
  return (
    <ActionSheet
      open
      title={p.req.fullName}
      cancelLabel={t.staffKit.cancel}
      onClose={p.onClose}
      actions={[
        ...p.req.suggestions.map((s) => ({
          label: s.groupName
            ? t.joinReq.linkGroup.replace('{name}', s.fullName).replace('{group}', s.groupName)
            : t.joinReq.link.replace('{name}', s.fullName),
          onSelect: act(() => p.onLink(s.studentId)),
        })),
        { label: c.addNew, onSelect: act(p.onAdd) },
        { label: c.stranger, tone: 'danger' as const, onSelect: act(p.onReject) },
      ]}
    />
  );
}

/** Shu guruh QR'i orqali kelib, roʻyxatda topilmaganlar va ularga qaror. */
function useUnknown(groupId: string, name: string) {
  const haptic = useHaptic();
  const requests = useJoinRequests(true, LIVE_MS);
  const [who, setWho] = useState<StudentJoinRequestItem | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const join = useJoinGroup(confirmNew, () => void requests.refetch());
  const add = (r: StudentJoinRequestItem, sure: boolean) => {
    haptic.selection();
    setConfirmNew(sure);
    join.pick(r.id, { id: groupId, name }, sure);
  };
  const items = (requests.data ?? []).filter((r) => r.invitedGroup?.id === groupId);
  const asking = join.step && items.find((r) => r.id === join.step?.id);
  return { items, who, setWho, add, join, asking };
}

/** «Bu kim?» roʻyxatidagi qaror. */
function Decide({ who, u }: { who: StudentJoinRequestItem; u: ReturnType<typeof useUnknown> }) {
  return (
    <WhoSheet
      req={who}
      onClose={() => u.setWho(null)}
      onLink={(studentId) => u.join.decide({ id: who.id, decision: { action: 'link', studentId } })}
      onAdd={() => u.add(who, true)}
      onReject={() => u.join.decide({ id: who.id, decision: { action: 'reject' } })}
    />
  );
}

/** `/staff/parentless/$id` — guruhning QR sahifasi. */
export function StaffParentConnectPage() {
  const { id } = useParams({ from: '/staff/parentless/$id' });
  const navigate = useNavigate();
  const students = useParentConnect(id);
  const name = useGroups('current').data?.find((g) => g.id === id)?.name ?? '';
  const u = useUnknown(id, name);
  const error = u.join.error ?? (students.data ? null : students.error);
  const step = u.join.step;
  return (
    <>
      <ErrorNotice error={error} />
      {step && u.asking ? (
        <JoinMonthView
          req={u.asking}
          {...step}
          saving={u.join.busy}
          onBack={u.join.back}
          onSave={(full) => u.join.accept(step.id, step.group.id, full)}
        />
      ) : (
        <ParentConnectView
          name={name}
          qr={<GroupQr id={id} name={name} />}
          students={students.data}
          unknown={u.items}
          busy={u.join.busy}
          onAdd={(r) => u.add(r, false)}
          onWho={u.setWho}
          onStudent={(studentId) =>
            void navigate({ to: '/staff/student/$id', params: { id: studentId } })
          }
        />
      )}
      {u.who && <Decide who={u.who} u={u} />}
    </>
  );
}
