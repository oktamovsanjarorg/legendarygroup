import type {
  FirstMonthQuote,
  GroupListItem,
  GuardianLinkRequest,
  StudentJoinRequestItem,
} from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { Avatar, EmptyState, ListItem, Section, useMainButton, useWide } from '@lg/ui-tg';
import { Check } from 'lucide-react';
import { Fragment, type ReactNode, useState } from 'react';
import { agoText } from '../../data/day-text.js';
import { FirstMonthChoice } from './first-month-choice.js';

const j = t.joinReq;
const i = t.invites;

export const nameOf = (r: StudentJoinRequestItem) =>
  r.username ? `${r.fullName} (@${r.username})` : r.fullName;

const subtitleOf = (r: StudentJoinRequestItem, today: string) =>
  [formatPhone(r.phone), r.phoneVerified ? null : j.typed, agoText(r.createdAt, today)]
    .filter(Boolean)
    .join(' · ');

/** 47-band: bazada aniq mos oʻquvchi(lar) — «yangi oʻquvchi» faqat ataylab. */
export const strongOf = (r: StudentJoinRequestItem) => r.suggestions.filter((s) => s.strong);

type JoinTarget = Pick<GroupListItem, 'id' | 'name'>;

export interface OneTapActions {
  onLink: (r: StudentJoinRequestItem, studentId: string) => void;
  /** T-558: guruh havolasi bilan kelgan — oʻsha guruhga bir bosishda. */
  onInvited: (r: StudentJoinRequestItem, group: JoinTarget) => void;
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
}: OneTapActions & { r: StudentJoinRequestItem; busy: boolean }) {
  const student = r.suggestions.find((s) => s.invited);
  const group = !student && strongOf(r).length === 0 ? r.invitedGroup : null;
  if (!student && !group) return null;
  const [note, label, run] = student
    ? [
        i.joinStudent.replace('{name}', student.fullName),
        i.joinLink.replace('{name}', student.fullName),
        () => onLink(r, student.studentId),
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

interface ListProps extends OneTapActions {
  items: readonly StudentJoinRequestItem[];
  today: string;
  busy: boolean;
  onOpen: (r: StudentJoinRequestItem) => void;
}

/** Telefonda — bitta roʻyxat; kompyuterda har soʻrov alohida karta, yonma-yon. */
function RequestList({ items, today, busy, onOpen, ...on }: ListProps) {
  const wide = useWide();
  const rows = items.map((r) => (
    <Fragment key={r.id}>
      <ListItem
        before={<Avatar name={r.fullName} />}
        title={nameOf(r)}
        subtitle={subtitleOf(r, today)}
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

function ParentList(p: {
  links: readonly GuardianLinkRequest[];
  today: string;
  onOpen: (r: GuardianLinkRequest) => void;
}) {
  if (p.links.length === 0) return null;
  return (
    <Section title={j.parents}>
      {p.links.map((r) => (
        <ListItem
          key={r.id}
          before={<Avatar name={r.fullName} />}
          title={r.fullName}
          subtitle={`${formatPhone(r.phone)} · ${agoText(r.createdAt, p.today)}`}
          chevron
          onClick={() => p.onOpen(r)}
        />
      ))}
    </Section>
  );
}

/**
 * «Yangi oʻquvchilar» (T-229) va ota-ona bogʻlanish soʻrovlari (MS-11) — bitta sahifa (T-624).
 * `parentsFirst` — eski «Bogʻlanish soʻrovlari» havolasidan kelganda ota-onalar tepada.
 */
export function JoinRequestsView({
  links,
  parentsFirst = false,
  onParent,
  busy = false,
  ...list
}: Omit<ListProps, 'busy'> & {
  busy?: boolean;
  links: readonly GuardianLinkRequest[];
  parentsFirst?: boolean;
  onParent: (r: GuardianLinkRequest) => void;
}) {
  const students = list.items.length > 0 && <RequestList busy={busy} {...list} />;
  const parents = <ParentList links={links} today={list.today} onOpen={onParent} />;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{j.title}</h1>
        <p className="text-sm text-text-muted">{j.hint}</p>
      </header>
      {list.items.length + links.length === 0 && <EmptyState title={j.empty} hint={j.emptyHint} />}
      {parentsFirst && parents}
      {students}
      {!parentsFirst && parents}
    </main>
  );
}

type GroupLine = Pick<GroupListItem, 'name'> &
  Partial<Pick<GroupListItem, 'course' | 'mainTeacher'>>;

const groupLine = (g: GroupLine) =>
  [g.course?.name, g.mainTeacher?.fullName].filter(Boolean).join(' · ');

/** T-532: guruh tanlandi, oy oʻrtasi — shu oy uchun qancha toʻlashi (kelgan kun — bugun). */
export function JoinMonthView(p: {
  req: StudentJoinRequestItem;
  group: GroupLine;
  quote: FirstMonthQuote;
  saving: boolean;
  /** Guruhga bosilsa — roʻyxatga qaytadi. */
  onBack: () => void;
  onSave: (firstMonthFull: boolean) => void;
  notice?: ReactNode;
}) {
  const [full, setFull] = useState(false);
  useMainButton({ text: j.add, loading: p.saving, onClick: () => p.onSave(full) });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6 desk:w-full desk:max-w-2xl">
      {p.notice}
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
