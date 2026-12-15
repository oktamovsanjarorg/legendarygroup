import type { GroupListItem, JoinSuggestion, StudentJoinRequestItem } from '@lg/contracts';
import { formatDateTime, formatPhone, miniappMessages as t } from '@lg/i18n';
import { ActionSheet, EmptyState, ListItem, Section } from '@lg/ui-tg';
import { useState } from 'react';
import { CallLink } from './kit.js';

const j = t.joinReq;

const nameOf = (r: StudentJoinRequestItem) =>
  r.username ? `${r.fullName} (@${r.username})` : r.fullName;

const subtitleOf = (r: StudentJoinRequestItem) =>
  [formatPhone(r.phone), r.phoneVerified ? null : j.typed, formatDateTime(new Date(r.createdAt))]
    .filter(Boolean)
    .join(' · ');

/** 47-band: bazada aniq mos oʻquvchi(lar) — «yangi oʻquvchi» faqat ataylab. */
export const strongOf = (r: StudentJoinRequestItem) => r.suggestions.filter((s) => s.strong);

const linkLabel = (s: JoinSuggestion) =>
  s.groupName
    ? j.linkGroup.replace('{name}', s.fullName).replace('{group}', s.groupName)
    : j.link.replace('{name}', s.fullName);

export interface JoinActions {
  onLink: (r: StudentJoinRequestItem, s: JoinSuggestion) => void;
  onGroup: (r: StudentJoinRequestItem) => void;
  onReject: (r: StudentJoinRequestItem) => void;
}

/**
 * T-229 «Yangi oʻquvchilar»: botga havolasiz kelganlar. Bosilsa — botdagi kartadagi kabi:
 * oʻxshash oʻquvchiga bogʻlash, guruhga yangi oʻquvchi qilib qoʻshish yoki «Begona».
 */
export function JoinRequestsView({
  items,
  busy = false,
  ...on
}: JoinActions & { items: readonly StudentJoinRequestItem[]; busy?: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find((r) => r.id === openId);
  const act = (run: (r: StudentJoinRequestItem) => void) => () => {
    setOpenId(null);
    if (open) run(open);
  };
  const actions = open
    ? [
        ...open.suggestions.map((s) => ({
          label: linkLabel(s),
          onSelect: act((r) => on.onLink(r, s)),
        })),
        {
          label: strongOf(open).length > 0 ? j.groupOther : j.group,
          onSelect: act(on.onGroup),
        },
        { label: j.reject, tone: 'danger' as const, onSelect: act(on.onReject) },
      ]
    : [];
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 pb-6">
      <h1 className="px-2 text-2xl font-bold text-text">{j.title}</h1>
      {items.length === 0 ? (
        <EmptyState title={j.empty} hint={j.emptyHint} />
      ) : (
        <>
          <p className="px-2 text-sm text-text-muted">{j.hint}</p>
          <Section>
            {items.map((r) => (
              <ListItem
                key={r.id}
                title={nameOf(r)}
                subtitle={subtitleOf(r)}
                chevron
                disabled={busy}
                onClick={() => setOpenId(r.id)}
              />
            ))}
          </Section>
        </>
      )}
      <ActionSheet
        open={open !== undefined}
        title={open && nameOf(open)}
        cancelLabel={j.cancel}
        onClose={() => setOpenId(null)}
        actions={actions}
      >
        {open && <CallLink phone={open.phone} />}
      </ActionSheet>
    </main>
  );
}

/** Guruhga yangi oʻquvchi qilib qoʻshish: joriy guruhlar (ustozga — server oʻz guruhlari bilan cheklaydi). */
export function JoinGroupView({
  req,
  groups,
  busy,
  onPick,
}: {
  req: StudentJoinRequestItem;
  groups: readonly GroupListItem[];
  busy: boolean;
  onPick: (g: GroupListItem) => void;
}) {
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 pb-6">
      <h1 className="px-2 text-xl font-semibold text-text">{j.pickGroup}</h1>
      <p className="px-2 text-sm text-text-muted">{nameOf(req)}</p>
      {strongOf(req).length > 0 && (
        <div role="alert" className="mx-2 flex flex-col gap-1 rounded-xl bg-warning-bg p-3">
          <p className="text-base font-semibold text-text">
            {j.strongWarn.replace(
              '{names}',
              strongOf(req)
                .map((s) => s.fullName)
                .join(', '),
            )}
          </p>
          <p className="text-sm text-text-muted">{j.strongConfirm}</p>
        </div>
      )}
      <Section>
        {groups.map((g) => (
          <ListItem
            key={g.id}
            title={g.name}
            subtitle={[g.course.name, g.mainTeacher?.fullName].filter(Boolean).join(' · ')}
            chevron
            disabled={busy}
            onClick={() => onPick(g)}
          />
        ))}
      </Section>
    </main>
  );
}
