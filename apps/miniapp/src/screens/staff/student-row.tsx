import { formatMoney, formatPhone, miniappMessages as t } from '@lg/i18n';
import { Avatar, RowButton } from '@lg/ui-tg';
import type { Debt, RosterStudent } from '../../data/student-roster.js';
import { MANY_ABSENT } from './student-tags.js';

const c = t.students;
const fill = (tpl: string, n: number | string) => tpl.replace('{n}', String(n));

export interface RowContext {
  /** Guruhning qisqa nomi: `id` → «9-A». */
  shorts: ReadonlyMap<string, string>;
  /** Raqam qidirilganda kod va telefon koʻrinadi — nega topilgani bilinsin. */
  number: string | null;
  /** Kod boʻyicha tartiblangan — kod ham yoziladi. */
  withCode: boolean;
  /** «Ota-onasiz» tanlangan: har qatorda «Ulash». */
  inviting: boolean;
  /** Qarzlar kelgan (yoki koʻrish ruxsati yoʻq) — «Ulash» keyin joyini almashtirmaydi. */
  settled: boolean;
}

export interface RowData {
  s: RosterStudent;
  debt: Debt | undefined;
  absent: number;
}

/** Oʻzi ham, ota-onasi ham botda emas: hech qanday xabar bormaydi. */
const offBot = (s: RosterStudent): boolean => !s.archived && !s.onBot && !s.parentOnBot;

interface Fact {
  text: string;
  warn: boolean;
}

/** Qarz: odatda oʻngda summa, bu yerda muddati; oʻngda «Ulash» tursa — summasi. */
function debtFacts(debt: Debt | undefined, inviting: boolean): Fact[] {
  if (!debt) return [];
  if (inviting) {
    const sum = formatMoney(debt.amount, { withCurrency: false });
    return [{ text: c.owes.replace('{sum}', sum), warn: true }];
  }
  return debt.days > 0 ? [{ text: fill(c.overdue, debt.days), warn: true }] : [];
}

/**
 * Eng muhimi birinchi: muzlatilgan → koʻp qoldirgan → botda yoʻq → qarz muddati → qoldirgan.
 * Oʻngda summa yoki «Ulash» boʻlsa bitta gap, boʻlmasa ikkita; qolgani kartada.
 */
function facts({ s, debt, absent }: RowData, inviting: boolean): Fact[] {
  const many = absent >= MANY_ABSENT;
  const missed = absent > 0 ? [{ text: fill(c.absent, absent), warn: many }] : [];
  const owed = debtFacts(debt, inviting);
  return [
    ...(s.frozen ? [{ text: c.frozen, warn: false }] : []),
    ...(inviting ? owed : []),
    ...(many ? missed : []),
    ...(offBot(s) ? [{ text: c.noBot, warn: true }] : []),
    ...(inviting ? [] : owed),
    ...(many ? [] : missed),
  ].slice(0, s.parentOnBot && !debt ? 2 : 1);
}

/** Shundan uzun ikki nom telefonda bir qatorga sigʻmaydi. */
const TWO_NAMES = 14;

/** «9-A»; ikkitasi «9-A, B1», sigʻmasa yoki koʻp boʻlsa «9-A +2». Yonida gap boʻlmasa — toʻliq nomi. */
function groupText(s: RosterStudent, shorts: RowContext['shorts'], full: boolean): string {
  const [first, ...rest] = s.groups;
  if (!first) return s.archived ? '' : c.noGroup;
  if (rest.length === 0 && full) return first.name;
  const names = s.groups.map((g) => shorts.get(g.id) ?? g.name);
  const all = names.join(', ');
  return names.length <= 2 && (rest.length === 0 || all.length <= TWO_NAMES)
    ? all
    : `${names[0] ?? first.name} +${rest.length}`;
}

/** Topilgan telefon; server ikkinchi ota-onadan topgan boʻlsa — asosiysi. */
function phoneOf(s: RosterStudent, digits: string): string | undefined {
  return s.phones.find((p) => p.replace(/\D/g, '').includes(digits)) ?? s.phones[0];
}

function line(row: RowData, ctx: RowContext): { parts: string[]; warn: boolean } {
  const { s } = row;
  const said = facts(row, ctx.inviting);
  const phone = ctx.number !== null || s.archived ? phoneOf(s, ctx.number ?? '') : undefined;
  const coded = ctx.number !== null || ctx.withCode || s.archived;
  const extra = [coded && s.code, phone && formatPhone(phone)].filter((x): x is string => !!x);
  const texts = ctx.number === null ? said.map((f) => f.text) : [];
  const group = groupText(s, ctx.shorts, extra.length + texts.length === 0);
  return {
    parts: [group, ...extra, ...texts].filter(Boolean),
    warn: texts.length > 0 && said.some((f) => f.warn),
  };
}

/**
 * Boʻlaklar « · » bilan; sigʻmasa boʻlak butunligicha keyingi qatorga tushadi, nuqtasi esa
 * koʻrinmaydi (chapga surilib kesiladi) — «Kimyo (1-» kabi boʻlinish yoʻq.
 */
const Parts = ({ items, warn }: { items: readonly string[]; warn: boolean }) => (
  <span className="block overflow-hidden">
    <span
      className={`-ml-3 flex flex-wrap text-sm leading-snug ${warn ? 'text-warning' : 'text-text-muted'}`}
    >
      {items.map((x) => (
        <span key={x} className="flex max-w-full min-w-0">
          <span aria-hidden className="w-3 shrink-0 text-center">
            ·
          </span>
          <span className="min-w-0 truncate">{x}</span>
        </span>
      ))}
    </span>
  </span>
);

const DebtSum = ({ amount }: { amount: bigint }) => (
  <span className="shrink-0 text-base font-bold whitespace-nowrap text-danger tabular-nums">
    <span className="sr-only">{c.debt} </span>
    {formatMoney(amount, { withCurrency: false })}
  </span>
);

/** «Ulash»: botda hech kimi yoʻqda (qarzdorda oʻrnida qarz), «Ota-onasiz»da — hammada. */
const canInvite = ({ s, debt }: RowData, ctx: RowContext): boolean =>
  ctx.settled &&
  !s.archived &&
  !s.parentOnBot &&
  (ctx.inviting || (!s.onBot && debt === undefined));

/** MS-04 qatori: rangli bosh harflar, ism, guruh va eng muhim gap; oʻngda qarz yoki «Ulash». */
export function StudentRow(p: {
  row: RowData;
  ctx: RowContext;
  /** Kompyuterda kartasi yonida ochiq turgani. */
  current: boolean;
  onOpen: () => void;
  /** Boʻlmasa «Ulash» yoʻq (toʻlov uchun tanlash). */
  onInvite?: (() => void) | undefined;
}) {
  const { s, debt } = p.row;
  const { parts, warn } = line(p.row, p.ctx);
  const invite = p.onInvite && canInvite(p.row, p.ctx);
  return (
    <li className={`flex items-center ${p.current ? 'bg-primary/10' : ''}`}>
      <button
        type="button"
        aria-current={p.current || undefined}
        onClick={p.onOpen}
        className={`flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left active:bg-surface desk:hover:bg-surface/60 ${invite ? 'pr-2' : 'pr-3.5'}`}
      >
        <Avatar name={s.name} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base leading-snug font-semibold break-words text-text">
            {s.name}
          </span>
          <Parts items={parts} warn={warn} />
        </span>
        {debt && !invite && <DebtSum amount={debt.amount} />}
      </button>
      {invite && (
        <span className="pr-3.5">
          <RowButton
            tone="soft"
            label={c.inviteLabel.replace('{name}', s.name)}
            onClick={() => p.onInvite?.()}
          >
            {c.invite}
          </RowButton>
        </span>
      )}
    </li>
  );
}
