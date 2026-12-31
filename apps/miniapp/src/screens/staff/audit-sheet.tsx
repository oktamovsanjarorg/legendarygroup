import type { AuditLogItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { ArrowLeftRight } from 'lucide-react';
import {
  actionLabel,
  auditLook,
  changesOf,
  fieldLabel,
  targetText,
  timeText,
  valueText,
} from '../../data/audit-look.js';

const c = t.audit;

type Change = ReturnType<typeof changesOf>['changes'][number];

function ChangeRow({ d, reason }: { d: Change; reason: string | null }) {
  const before = valueText(d.field, d.before);
  return (
    <ListItem
      before={<ToneIcon icon={ArrowLeftRight} tone="slate" />}
      title={<span className="break-words">{fieldLabel(d.field)}</span>}
      subtitle={
        <span className="flex flex-col">
          <span className="break-words">
            {before !== '—' && <s className="mr-2">{before}</s>}
            <span className="font-bold text-text">{valueText(d.field, d.after)}</span>
          </span>
          {reason && <span className="break-words">{c.reasonLine.replace('{text}', reason)}</span>}
        </span>
      }
    />
  );
}

/** Kim qilgan va kimga. Oʻquvchi boʻlsa — kartasiga oʻtiladi. */
function People(p: { item: AuditLogItem; onStudent?: (id: string) => void }) {
  const s = p.item.subject;
  const id = s?.studentId;
  return (
    <>
      <ListItem
        before={<Avatar name={p.item.userName} />}
        title={p.item.userName}
        subtitle={c.actor}
      />
      {s && (
        <ListItem
          before={<Avatar name={s.name} />}
          title={id ? s.name : targetText(p.item)}
          subtitle={id ? (s.detail ?? undefined) : undefined}
          chevron={Boolean(id && p.onStudent)}
          onClick={id && p.onStudent ? () => p.onStudent?.(id) : undefined}
        />
      )}
    </>
  );
}

/** Bitta yozuv (pastdan chiqadigan oyna ichi): kim, kimga, nima oʻzgardi (oldin → keyin). */
export function AuditRecord(p: {
  item: AuditLogItem;
  today: string;
  onStudent?: (id: string) => void;
}) {
  const x = p.item;
  const look = auditLook(x.action);
  const { changes, reason } = changesOf(x);
  return (
    <>
      <header className="flex items-center gap-3 px-1">
        <ToneIcon icon={look.icon} tone={look.tone} />
        <div className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold text-text">{actionLabel(x.action)}</h2>
          <p className="text-sm text-text-muted">{timeText(x.timestamp, p.today)}</p>
        </div>
      </header>
      <Section>
        <People item={x} onStudent={p.onStudent} />
        {changes.map((d, i) => (
          <ChangeRow key={d.field} d={d} reason={i === 0 ? reason : null} />
        ))}
        {changes.length === 0 && (
          <ListItem title={reason ? c.reasonLine.replace('{text}', reason) : c.noChanges} />
        )}
      </Section>
    </>
  );
}
