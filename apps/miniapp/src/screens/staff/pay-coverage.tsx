import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { InlineButton, ListItem, Section, TextField } from '@lg/ui-tg';
import { CalendarRange } from 'lucide-react';
import { useState } from 'react';

const p = t.staffPay;

export interface CoverRange {
  from: string;
  until: string;
}

export interface PayCoverageProps {
  /** Server taklifi (BR-40); `until: null` — narx yo'q yoki summa bir kunga yetmaydi. */
  suggested: { from: string; until: string | null; paidUntil: string | null } | null;
  /** Xodim tuzatgani (bo'lmasa — taklif saqlanadi). */
  override: CoverRange | null;
  hasAmount: boolean;
  onOverride: (v: CoverRange | null) => void;
}

export const rangeText = (r: CoverRange) =>
  p.coverageRange.replace('{from}', formatYmd(r.from)).replace('{until}', formatYmd(r.until));

function Editor(props: { initial: CoverRange; onDone: (v: CoverRange) => void }) {
  const [v, setV] = useState(props.initial);
  const bad = v.until < v.from;
  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <TextField
        label={p.coverageFrom}
        type="date"
        value={v.from}
        onChange={(e) => setV({ ...v, from: e.target.value })}
      />
      <TextField
        label={p.coverageUntil}
        type="date"
        value={v.until}
        min={v.from}
        error={bad ? p.coverageBad : null}
        onChange={(e) => setV({ ...v, until: e.target.value })}
      />
      {!bad && v.from && v.until && (
        <InlineButton onClick={() => props.onDone(v)}>{p.coverageApply}</InlineButton>
      )}
    </li>
  );
}

/** Ko'rsatiladigan muddat va izoh (tuzatilgan / hozir to'langan). */
function describe(props: PayCoverageProps) {
  const s = props.suggested;
  const auto = s?.until ? { from: s.from, until: s.until } : null;
  const shown = props.override ?? auto;
  let subtitle: string | undefined;
  if (props.override) subtitle = p.coverageEdited;
  else if (s?.paidUntil) subtitle = p.paidUntil.replace('{date}', formatYmd(s.paidUntil));
  let title: string = props.hasAmount ? p.coverageNone : p.coverageEnterAmount;
  if (shown) title = rangeText(shown);
  return { auto, shown, title, subtitle, from: s?.from ?? '' };
}

/** MS-07: «Qaysi muddat uchun» — taklif ko'rinadi, xodim tuzata oladi (T-196, BR-40). */
export function PayCoverage(props: PayCoverageProps) {
  const [editing, setEditing] = useState(false);
  const { auto, shown, title, subtitle, from } = describe(props);
  const canEdit = !editing && (props.hasAmount || shown !== null);
  return (
    <Section title={p.coverage}>
      <ListItem
        before={<CalendarRange className="size-5" aria-hidden />}
        title={title}
        subtitle={subtitle}
        after={
          canEdit ? (
            <InlineButton onClick={() => setEditing(true)}>{p.coverageEdit}</InlineButton>
          ) : undefined
        }
      />
      {editing && (
        <Editor
          initial={shown ?? { from, until: from }}
          onDone={(v) => {
            setEditing(false);
            props.onOverride(v);
          }}
        />
      )}
      {props.override && !editing && auto && (
        <li className="px-2 pb-2">
          <InlineButton onClick={() => props.onOverride(null)}>{p.coverageReset}</InlineButton>
        </li>
      )}
    </Section>
  );
}
