import { JOIN_INVITE_TTL_DAYS } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { BottomSheet, ListItem, Section, Segmented, ToneIcon, useHaptic } from '@lg/ui-tg';
import { CircleCheck, Printer } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  type Audience,
  isLinked,
  shareTextFor,
  useSendInviteSheet,
  useShareLink,
  useStudentInvite,
} from '../data/invites.js';
import { InvitePanel } from '../screens/common/invite-panel.js';

const c = t.invites;
const ONCE = c.once.replace('{n}', String(JOIN_INVITE_TTL_DAYS));

const Linked = () => (
  <p role="status" className="flex flex-col items-center gap-2 px-6 py-10 text-center text-text">
    <CircleCheck className="size-10 text-success" aria-hidden />
    {c.linked}
  </p>
);

/** Bitta odam uchun havola va QR. `own` — oʻquvchi oʻz ota-onasini chaqiradi. */
function PersonInvite(p: {
  id: string;
  name: string;
  audience: Audience;
  own?: boolean;
  print?: boolean | undefined;
}) {
  const invite = useStudentInvite(p.id, p.audience);
  const share = useShareLink();
  if (isLinked(invite.error)) return <Linked />;
  return (
    <div className="flex flex-col gap-3">
      <InvitePanel
        name={p.name}
        url={invite.data?.url ?? null}
        error={invite.isError ? errorText(invite.error) : null}
        onRetry={() => void invite.refetch()}
        scan={p.own ? c.scan.own : c.scan[p.audience]}
        note={ONCE}
        rule={p.audience === 'student' ? c.studentRule : undefined}
        onSend={(url) => share(url, shareTextFor(p.audience))}
      />
      {p.print && (
        <Section>
          <PrintRow
            title={c.print}
            hint={c.printHint}
            body={{ studentId: p.id, kind: p.audience }}
          />
        </Section>
      )}
    </div>
  );
}

/** «Oʻzi uchun / Ota-onasi uchun»: ikkalasi ham ochiq turadi, almashtirsa havola oʻzgarmaydi. */
export function StudentInvite(p: {
  id: string;
  name: string;
  /** Chop etish qatori ham boʻlsin. */
  print?: boolean;
}) {
  const [audience, setAudience] = useState<Audience>('guardian');
  return (
    <>
      <Segmented<Audience>
        label={c.audience}
        value={audience}
        options={(['student', 'guardian'] as const).map((value) => ({ value, label: c[value] }))}
        onChange={setAudience}
      />
      {(['student', 'guardian'] as const).map((a) => (
        <AudienceSlot key={a} active={a === audience}>
          <PersonInvite id={p.id} name={p.name} audience={a} print={p.print} />
        </AudienceSlot>
      ))}
    </>
  );
}

/** Birinchi marta tanlangandagina yaratiladi, keyin almashtirsa ham oʻsha havola turadi. */
function AudienceSlot({ active, children }: { active: boolean; children: ReactNode }) {
  const [seen, setSeen] = useState(active);
  if (active && !seen) setSeen(true);
  return seen ? <div hidden={!active}>{children}</div> : null;
}

/** «Chop etish» qatori: rasm yoki PDF bot chatiga keladi, natijasi shu yerda yoziladi. */
export function PrintRow(p: {
  title: string;
  hint: string;
  body: Parameters<ReturnType<typeof useSendInviteSheet>['mutate']>[0];
}) {
  const send = useSendInviteSheet();
  const haptic = useHaptic();
  // Bitta QR — rasm, har kishiga alohida — kartalar (PDF)
  const single = !('groupId' in p.body) || p.body.kind === 'group';
  const done = (n: number) => (single ? c.printed : c.printedCards.replace('{n}', String(n)));
  const text = send.isError ? errorText(send.error) : send.data ? done(send.data.count) : p.hint;
  const tone = send.isError ? 'text-danger' : send.data ? 'text-success' : '';
  return (
    <ListItem
      before={<ToneIcon icon={Printer} tone="slate" />}
      title={p.title}
      subtitle={
        <span role={send.isError ? 'alert' : 'status'} className={tone}>
          {text}
        </span>
      }
      disabled={send.isPending}
      onClick={() =>
        send.mutate(p.body, { onSuccess: () => haptic.success(), onError: () => haptic.error() })
      }
    />
  );
}

/** Oʻquvchi kartasidagi «Taklif» (T-552, T-558): QR, yuborish, nusxa, chop etish. */
export function StudentInviteSheet(p: { id: string; name: string; onClose: () => void }) {
  return (
    <BottomSheet cards wide label={c.title} onClose={p.onClose}>
      <h2 className="px-1 text-center text-lg font-bold text-balance break-words text-text">
        {p.name}
      </h2>
      <StudentInvite id={p.id} name={p.name} print />
    </BottomSheet>
  );
}

/** Oʻquvchi: «Ota-onamni ulash» — ota-onasi yonida boʻlsa QR, uzoqda boʻlsa «Yuborish». */
export function OwnGuardianSheet(p: { studentId: string; onClose: () => void }) {
  const title = t.studentPanel.linkGuardian;
  return (
    <BottomSheet cards wide label={title} onClose={p.onClose}>
      <h2 className="px-1 text-center text-lg font-bold text-text">{title}</h2>
      <PersonInvite id={p.studentId} name={title} audience="guardian" own />
    </BottomSheet>
  );
}
