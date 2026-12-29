import type {
  FirstMonthQuote,
  GroupListItem,
  JoinSuggestion,
  StudentJoinRequestItem,
} from '@lg/contracts';
import { formatDateTime, formatPhone, miniappMessages as t } from '@lg/i18n';
import { ActionSheet, EmptyState, ListItem, Section, useMainButton, useWide } from '@lg/ui-tg';
import { Check } from 'lucide-react';
import { Fragment, useState } from 'react';
import { FirstMonthChoice } from './first-month-choice.js';
import { CallLink } from './kit.js';

const j = t.joinReq;
const i = t.invites;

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

type JoinTarget = Pick<GroupListItem, 'id' | 'name'>;

export interface JoinActions {
  onLink: (r: StudentJoinRequestItem, s: JoinSuggestion) => void;
  onGroup: (r: StudentJoinRequestItem) => void;
  /** T-558: guruh havolasi bilan kelgan — oʻsha guruhga bir bosishda. */
  onInvited: (r: StudentJoinRequestItem, group: JoinTarget) => void;
  onReject: (r: StudentJoinRequestItem) => void;
}

/**
 * T-558: havola bilan kelgan — kimligi yoki guruhi maʼlum, roʻyxatning oʻzida bir bosish.
 * Bazada aniq mos boshqa bola boʻlsa, taklif qilinmaydi (47-band: takror yozuv boʻlmasin).
 */
function OneTap({
  r,
  busy,
  onLink,
  onInvited,
}: JoinActions & { r: StudentJoinRequestItem; busy: boolean }) {
  const student = r.suggestions.find((s) => s.invited);
  const group = !student && strongOf(r).length === 0 ? r.invitedGroup : null;
  if (!student && !group) return null;
  const [note, label, run] = student
    ? [
        i.joinStudent.replace('{name}', student.fullName),
        i.joinLink.replace('{name}', student.fullName),
        () => onLink(r, student),
      ]
    : [
        i.joinGroup.replace('{name}', group?.name ?? ''),
        i.joinAdd.replace('{name}', group?.name ?? ''),
        () => group && onInvited(r, group),
      ];
  return (
    <li className="flex flex-col gap-2 px-3.5 pt-1 pb-3 before:hidden!">
      <span className="text-sm break-words text-text-muted">{note}</span>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="min-h-11 rounded-[14px] bg-primary/12 px-3 py-1.5 text-base font-semibold break-words text-link hover:bg-primary/20 active:opacity-70 disabled:opacity-50"
      >
        {label}
      </button>
    </li>
  );
}

/** Telefonda — bitta roʻyxat; kompyuterda har soʻrov alohida karta, yonma-yon. */
function RequestList({
  items,
  busy,
  onOpen,
  ...on
}: JoinActions & {
  items: readonly StudentJoinRequestItem[];
  busy: boolean;
  onOpen: (r: StudentJoinRequestItem) => void;
}) {
  const wide = useWide();
  const rows = items.map((r) => (
    <Fragment key={r.id}>
      <ListItem
        title={nameOf(r)}
        subtitle={subtitleOf(r)}
        chevron
        disabled={busy}
        onClick={() => onOpen(r)}
      />
      <OneTap r={r} busy={busy} {...on} />
    </Fragment>
  ));
  if (!wide) return <Section>{rows}</Section>;
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      {rows.map((row) => (
        <Section key={row.key}>{row}</Section>
      ))}
    </div>
  );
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
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{j.title}</h1>
      {items.length === 0 ? (
        <EmptyState title={j.empty} hint={j.emptyHint} />
      ) : (
        <>
          <p className="px-1 text-sm text-text-muted">{j.hint}</p>
          <RequestList items={items} busy={busy} onOpen={(r) => setOpenId(r.id)} {...on} />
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

type GroupLine = Pick<GroupListItem, 'name'> &
  Partial<Pick<GroupListItem, 'course' | 'mainTeacher'>>;

const groupLine = (g: GroupLine) =>
  [g.course?.name, g.mainTeacher?.fullName].filter(Boolean).join(' · ');

/** Bitta tanlov: kompyuterda qatorlar choʻzilib ketmaydi. */
const NARROW = 'flex flex-col px-3.5 pt-3 pb-6 desk:mx-auto desk:w-full desk:max-w-2xl';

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
    <main className={`${NARROW} gap-3`}>
      <h1 className="px-1 text-2xl font-bold text-text">{j.pickGroup}</h1>
      <p className="px-1 text-sm text-text-muted">{nameOf(req)}</p>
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
            subtitle={groupLine(g)}
            chevron
            disabled={busy}
            onClick={() => onPick(g)}
          />
        ))}
      </Section>
    </main>
  );
}

/** T-532: guruh tanlandi, oy oʻrtasi — shu oy uchun qancha toʻlashi (kelgan kun — bugun). */
export function JoinMonthView(p: {
  req: StudentJoinRequestItem;
  group: GroupLine;
  quote: FirstMonthQuote;
  saving: boolean;
  /** Guruhga bosilsa — roʻyxatga qaytadi. */
  onBack: () => void;
  onSave: (firstMonthFull: boolean) => void;
}) {
  const [full, setFull] = useState(false);
  useMainButton({ text: j.add, loading: p.saving, onClick: () => p.onSave(full) });
  return (
    <main className={`${NARROW} gap-4`}>
      <h1 className="px-1 text-2xl font-bold text-text">{nameOf(p.req)}</h1>
      <Section>
        <ListItem
          title={<span className="font-semibold text-link">{p.group.name}</span>}
          subtitle={groupLine(p.group) || undefined}
          after={<Check className="size-5 text-primary" aria-label={t.staffNew.selected} />}
          disabled={p.saving}
          onClick={p.onBack}
        />
      </Section>
      <FirstMonthChoice quote={p.quote} full={full} onFull={setFull} />
    </main>
  );
}
