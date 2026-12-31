import type { FirstMonthQuote, GroupListItem, StudentJoinRequestItem } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  BottomSheet,
  ListItem,
  PillChoice,
  PrimaryButton,
  Section,
  SectionTitle,
  ToneIcon,
} from '@lg/ui-tg';
import { Link2, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useSheetBack } from '../../sheet-back.js';
import { CallRow } from './call.js';
import { FirstMonthChoice } from './first-month-choice.js';
import { nameOf, strongOf } from './join-requests.js';

const j = t.joinReq;

export interface JoinSheetProps {
  req: StudentJoinRequestItem;
  groups: readonly GroupListItem[];
  /** Oy oʻrtasi: shu guruhda shu oy uchun qancha toʻlashi soʻralmoqda (T-532). */
  month: { groupId: string; quote: FirstMonthQuote } | null;
  busy: boolean;
  notice?: ReactNode;
  onClose: () => void;
  onLink: (studentId: string) => void;
  onAdd: (group: GroupListItem) => void;
  onSaveMonth: (firstMonthFull: boolean) => void;
  /** Boshqa guruh tanlandi — oldingi summa bekor. */
  onRepick: () => void;
  onReject: () => void;
}

function Suggestions({ p }: { p: JoinSheetProps }) {
  const strong = strongOf(p.req);
  return (
    <>
      {p.req.suggestions.length > 0 && (
        <Section>
          {p.req.suggestions.map((s) => (
            <ListItem
              key={s.studentId}
              before={<ToneIcon icon={Link2} tone="blue" />}
              title={j.link.replace('{name}', s.fullName)}
              subtitle={s.groupName ?? undefined}
              chevron
              disabled={p.busy}
              onClick={() => p.onLink(s.studentId)}
            />
          ))}
        </Section>
      )}
      {strong.length > 0 && (
        <div role="alert" className="flex flex-col gap-1 rounded-xl bg-warning-bg p-3">
          <p className="text-base font-semibold text-text">
            {j.strongWarn.replace('{names}', strong.map((s) => s.fullName).join(', '))}
          </p>
          <p className="text-sm text-text-muted">{j.strongConfirm}</p>
        </div>
      )}
    </>
  );
}

/** Kelgan odam bosilganda: oʻxshash oʻquvchiga bogʻlash, guruhga qoʻshish, qoʻngʻiroq yoki rad. */
export function JoinSheet(p: JoinSheetProps) {
  useSheetBack(p.onClose);
  const invited = p.groups.find((g) => g.id === p.req.invitedGroup?.id);
  const [picked, setPicked] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const group = p.groups.find((g) => g.id === picked) ?? (picked === null ? invited : undefined);
  const month = p.month && p.month.groupId === group?.id ? p.month : null;
  return (
    <BottomSheet cards label={nameOf(p.req)} onClose={p.onClose}>
      <header className="flex items-center gap-3 px-1">
        <Avatar name={p.req.fullName} />
        <span className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold break-words text-text">{nameOf(p.req)}</h2>
          <span className="text-sm text-text-muted">{formatPhone(p.req.phone)}</span>
        </span>
      </header>
      {p.notice}
      <Suggestions p={p} />
      <section className="flex shrink-0 flex-col gap-2">
        <SectionTitle>{j.pickGroup}</SectionTitle>
        <PillChoice
          label={j.pickGroup}
          value={group?.id ?? null}
          options={p.groups.map((g) => ({ value: g.id, label: g.name }))}
          onChange={(id) => {
            if (id === null) return;
            setPicked(id);
            p.onRepick();
          }}
        />
      </section>
      {month && <FirstMonthChoice quote={month.quote} full={full} onFull={setFull} />}
      <div className="shrink-0">
        <PrimaryButton
          disabled={!group || p.busy}
          onClick={() => (month ? p.onSaveMonth(full) : group && p.onAdd(group))}
        >
          {j.add}
        </PrimaryButton>
      </div>
      <Section>
        <CallRow phone={p.req.phone} title={j.call} />
        <ListItem
          before={<ToneIcon icon={X} tone="red" />}
          title={<span className="text-danger">{j.reject}</span>}
          chevron
          disabled={p.busy}
          onClick={p.onReject}
        />
      </Section>
    </BottomSheet>
  );
}
