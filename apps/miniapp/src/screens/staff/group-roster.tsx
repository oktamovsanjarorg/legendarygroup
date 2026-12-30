import type { RosterItem } from '@lg/contracts';
import { compareUz, formatMoney, miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section } from '@lg/ui-tg';
import { useState } from 'react';
import type { GroupNumbers } from '../../data/group-today.js';
import { pctText } from '../../data/results-format.js';
import { Parts } from './calendar-week.js';
import { EmptyRow } from './form-kit.js';
import type { StudentHit } from './search.js';
import { MANY_ABSENT } from './student-tags.js';

const c = t.staffGroups;
const fill = (tpl: string, n: number) => tpl.replace('{n}', String(n));

export type RosterFilter = 'all' | 'debt' | 'absent';
const FILTERS = ['all', 'debt', 'absent'] as const satisfies readonly RosterFilter[];

/** Bo'lim sharti — faqat mavjud teglardan (qarz, oy davomati); yangi hisob yo'q. */
export const PICK_ROSTER: Record<RosterFilter, (hit: StudentHit | undefined) => boolean> = {
  all: () => true,
  debt: (h) => h !== undefined && h.debt > 0n,
  absent: (h) => (h?.month?.absent ?? 0) >= MANY_ABSENT,
};

/** Oʻzi ham, ota-onasi ham botda emas: hech qanday xabar bormaydi. */
export const offBot = (h: StudentHit): boolean =>
  h.telegram === false && h.guardianTelegram !== true;

interface Fact {
  text: string;
  warn: boolean;
}

/** Eng muhimi birinchi: koʻp qoldirgan → botda yoʻq → qoldirgan → kechikkan. */
function monthFacts(h: StudentHit): Fact[] {
  const { absent, late } = h.month ?? { absent: 0, late: 0 };
  const many = absent >= MANY_ABSENT;
  const missed = absent > 0 ? [{ text: fill(c.row.absent, absent), warn: many }] : [];
  return [
    ...(many ? missed : []),
    ...(offBot(h) ? [{ text: c.row.noBot, warn: true }] : []),
    ...(many ? [] : missed),
    ...(late > 0 ? [{ text: fill(c.row.late, late), warn: false }] : []),
  ];
}

/** Avval holati. Ikkitagacha, oʻngda qarz tursa — bittasi; aytadigani yoʻq — «Hammasi joyida». */
function facts(s: RosterItem, h: StudentHit | undefined): { texts: string[]; warn: boolean } {
  const state = c.states[s.state] ? [{ text: c.states[s.state], warn: false }] : [];
  const fine = h ? [{ text: c.row.fine, warn: false }] : [];
  const all = [...state, ...(h ? monthFacts(h) : [])];
  const said = (all.length > 0 ? all : fine).slice(0, h && h.debt > 0n ? 1 : 2);
  return { texts: said.map((f) => f.text), warn: said.some((f) => f.warn) };
}

const DebtSum = ({ amount }: { amount: bigint }) => (
  <span className="text-base font-bold whitespace-nowrap text-danger tabular-nums">
    <span className="sr-only">{c.row.debt} </span>
    {formatMoney(amount, { withCurrency: false })}
  </span>
);

function Row(p: { s: RosterItem; hit: StudentHit | undefined; onStudent: (id: string) => void }) {
  const { texts, warn } = facts(p.s, p.hit);
  return (
    <ListItem
      before={<Avatar name={p.s.fullName} />}
      title={p.s.fullName}
      subtitle={
        texts.length > 0 && (
          <span className={warn ? 'text-warning' : ''}>
            <Parts items={texts} />
          </span>
        )
      }
      after={p.hit && p.hit.debt > 0n && <DebtSum amount={p.hit.debt} />}
      onClick={() => p.onStudent(p.s.studentId)}
    />
  );
}

const LOOK: Record<RosterFilter, string> = {
  all: 'bg-bg text-text',
  debt: 'bg-danger-bg text-danger',
  absent: 'bg-warning-bg text-warning',
};
const ON: Record<RosterFilter, string> = {
  all: 'bg-primary font-semibold text-primary-text',
  debt: 'bg-danger-bg font-semibold text-danger ring-2 ring-current ring-inset',
  absent: 'bg-warning-bg font-semibold text-warning ring-2 ring-current ring-inset',
};

/** «Hammasi 11 · Qarzdor 4 · Koʻp qoldirgan 2»: bittasi tanlanadi. */
const RosterPills = (p: {
  value: RosterFilter;
  count: (f: RosterFilter) => number;
  onChange: (f: RosterFilter) => void;
}) => (
  <div
    role="radiogroup"
    aria-label={c.rosterLabel}
    className="flex flex-wrap gap-1.5 min-[375px]:gap-2"
  >
    {FILTERS.map((f) => (
      <button
        key={f}
        type="button"
        role="radio"
        aria-checked={f === p.value}
        onClick={() => p.onChange(f)}
        className={`min-h-10 rounded-full px-2.5 text-[13px] whitespace-nowrap active:opacity-80 min-[375px]:px-3 min-[375px]:text-[15px] min-[390px]:px-3.5 ${f === p.value ? ON[f] : LOOK[f]}`}
      >
        {c.roster[f]} {p.count(f)}
      </button>
    ))}
  </div>
);

/** Shu oyda guruh oʻrtachasi; birorta ham dars boʻlmagan oyda koʻrinmaydi. */
export function NumberTiles({ numbers, month }: { numbers: GroupNumbers; month: string }) {
  const keys = ['attendance', 'homework', 'tests'] as const;
  if (keys.every((k) => numbers[k] === null)) return null;
  return (
    <div
      role="group"
      aria-label={c.numbersLabel.replace('{month}', month)}
      className="grid grid-cols-3 gap-2"
    >
      {keys.map((k) => (
        <p
          key={k}
          className="flex min-w-0 flex-col rounded-2xl bg-bg px-3 py-2.5 text-[13px] leading-snug text-text-muted min-[375px]:text-sm desk:border desk:border-border desk:px-4 desk:py-3"
        >
          <b className="text-[19px] leading-tight text-text tabular-nums min-[375px]:text-[22px]">
            {pctText(numbers[k])}
          </b>
          {c.numbers[k]}
        </p>
      ))}
    </div>
  );
}

export interface RosterProps {
  roster: readonly RosterItem[];
  /** T-230: oʻquvchi teglari; yuklanmagan boʻlsa — izohsiz va boʻlimlarsiz. */
  tags?: ReadonlyMap<string, StudentHit> | undefined;
  onStudent: (id: string) => void;
}

/**
 * Guruh oʻquvchilari: ism A–Z; «Hammasi · Qarzdor · Koʻp qoldirgan» (soni bilan) — qarzdorlardan
 * soʻrash yoki qoldirganlar bilan gaplashish uchun roʻyxat bir bosishda ajraladi.
 */
export function Roster(p: RosterProps) {
  const [filter, setFilter] = useState<RosterFilter>('all');
  const list = p.roster
    .filter((s) => s.state !== 'ended')
    .sort((a, b) => compareUz(a.fullName, b.fullName));
  const hit = (s: RosterItem) => p.tags?.get(s.studentId);
  const count = (f: RosterFilter) => list.filter((s) => PICK_ROSTER[f](hit(s))).length;
  const shown = list.filter((s) => PICK_ROSTER[filter](hit(s)));
  return (
    <>
      {p.tags && list.length > 0 && (
        <RosterPills value={filter} count={count} onChange={setFilter} />
      )}
      <Section columns>
        {shown.length === 0 && <EmptyRow text={c.rosterEmpty[filter]} />}
        {shown.map((s) => (
          <Row key={s.enrollmentId} s={s} hit={hit(s)} onStudent={p.onStudent} />
        ))}
      </Section>
    </>
  );
}
