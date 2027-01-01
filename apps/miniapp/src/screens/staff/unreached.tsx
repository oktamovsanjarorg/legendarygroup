import type { UndeliveredNotificationItem } from '@lg/contracts';
import { formatDateTime, miniappMessages as t, spacePhones } from '@lg/i18n';
import {
  Avatar,
  BottomSheet,
  EmptyState,
  ListItem,
  PillChoice,
  PrimaryButton,
  Section,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { UserRound } from 'lucide-react';
import { useState } from 'react';
import { retryable, undeliveredReason } from '../../data/staff-undelivered.js';
import { matches, type Unreached, type UnreachedFilter } from '../../data/unreached.js';
import { CallDot, CallRow } from './call.js';
import { Screen } from './form-kit.js';
import { PersonRow } from './person-row.js';

const c = t.undelivered;

interface Actions {
  onStudent: (studentId: string) => void;
  onRetry: (ids: readonly string[]) => void;
}

function Message(p: {
  m: UndeliveredNotificationItem;
  canRetry: boolean;
  onRetry: (ids: readonly string[]) => void;
}) {
  return (
    <li className="flex flex-col gap-1.5 px-3.5 py-2.5">
      <span className="text-sm text-text-muted">
        {`${c.types[p.m.type]} · ${undeliveredReason(p.m)} · ${formatDateTime(new Date(p.m.createdAt))}`}
      </span>
      <span className="text-base break-words whitespace-pre-wrap text-text">
        {spacePhones(p.m.body)}
      </span>
      {p.canRetry && p.m.retryable && (
        <PrimaryButton onClick={() => p.onRetry([p.m.id])}>{c.retry}</PrimaryButton>
      )}
    </li>
  );
}

/** Odam bosilganda: kartasi, yetmagan xabarlari va qayta yuborish. */
function PersonSheet({ p, onClose, ...on }: Actions & { p: Unreached; onClose: () => void }) {
  return (
    <BottomSheet cards label={p.name} onClose={onClose}>
      <header className="flex items-center gap-3 px-1">
        <Avatar name={p.name} />
        <span className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold break-words text-text">{p.name}</h2>
          <span className="text-sm break-words text-text-muted">{p.about}</span>
        </span>
      </header>
      {p.students.length > 0 && (
        <Section>
          {p.students.map((s) => (
            <ListItem
              key={s.id}
              before={<ToneIcon icon={UserRound} tone="blue" />}
              title={s.name}
              subtitle={c.card}
              chevron
              onClick={() => on.onStudent(s.id)}
            />
          ))}
        </Section>
      )}
      {p.messages.length > 0 && (
        <Section>
          {p.messages.map((m) => (
            <Message
              key={m.id}
              m={m}
              canRetry={!p.blocked}
              onRetry={(ids) => {
                onClose();
                on.onRetry(ids);
              }}
            />
          ))}
        </Section>
      )}
      {p.phone && (
        <Section>
          <CallRow phone={p.phone} title={c.call} />
        </Section>
      )}
    </BottomSheet>
  );
}

export interface UnreachedViewProps extends Actions {
  people: readonly Unreached[];
  filter: UnreachedFilter;
  busy: boolean;
  onFilter: (f: UnreachedFilter) => void;
}

/** «Xabar bormayapti» (MS-26, T-155, T-523): qoʻngʻiroq qatorning oʻzida. */
export function UnreachedView(p: UnreachedViewProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const shown = p.people.filter((x) => matches(x, p.filter));
  const open = shown.find((x) => x.userId === openId);
  const reachable = shown.filter((x) => !x.blocked);
  const again = retryable(reachable.flatMap((x) => x.messages)).map((m) => m.id);
  useMainButton({
    text: c.retryAll.replace('{n}', String(again.length)),
    visible: again.length > 0,
    loading: p.busy,
    onClick: () => p.onRetry(again),
  });
  // Yetmagan xabari yoʻq, bitta farzandli — oyna ortiqcha: toʻgʻri kartaga.
  const press = (x: Unreached) => {
    const [only, second] = x.students;
    if (x.messages.length === 0 && only && !second) p.onStudent(only.id);
    else setOpenId(x.userId);
  };
  return (
    <Screen title={c.title} subtitle={c.hint} narrow>
      <PillChoice<UnreachedFilter>
        label={c.filterLabel}
        value={p.filter}
        options={(['all', 'blocked', 'failed'] as const).map((value) => ({
          value,
          label: value === 'all' ? `${c.filters.all} ${p.people.length}` : c.filters[value],
        }))}
        onChange={(v) => v !== null && p.onFilter(v)}
      />
      {shown.length === 0 ? (
        <EmptyState title={c.empty} hint={c.emptyHint} />
      ) : (
        <Section footer={shown.some((x) => x.blocked) ? c.footer : undefined}>
          {shown.map((x) => (
            <PersonRow
              key={x.userId}
              name={x.name}
              subtitle={x.about}
              end={x.phone ? <CallDot phone={x.phone} name={x.name} /> : undefined}
              onOpen={() => press(x)}
            />
          ))}
        </Section>
      )}
      {open && <PersonSheet p={open} onClose={() => setOpenId(null)} {...p} />}
    </Screen>
  );
}
