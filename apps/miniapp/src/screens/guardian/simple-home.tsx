import { formatDateShort, formatMoney, miniappMessages as t } from '@lg/i18n';
import { ChildSwitcher, EmptyState } from '@lg/ui-tg';
import { ArrowDown, ArrowUp, ChartLine, MessageCircle } from 'lucide-react';
import type { GuardianHome, GuardianLastTest } from '@lg/contracts';
import { AbsenceButton } from '../common/absence-button.js';
import { PaidMonthsRow } from '../common/paid-months.js';
import { AssignedTestsCard } from './assigned-tests.js';
import { AttentionCard, LastTestCard } from './attention.js';
import { type ChildSummary, TodayCard } from './home.js';
import type { ChildResults } from './results.js';

const s = t.simpleHome;

interface Props {
  items: readonly ChildSummary[];
  selected: string;
  onSelect: (id: string) => void;
  /** Tanlangan farzand natijalari (hali yuklanmagan boʻlsa — `undefined`, bloklar chiqmaydi). */
  results?: ChildResults;
  onPay: () => void;
  /** T-529: «Dekabr toʻlangan» bosildi — chek (MG-05a). */
  onReceipt?: (receiptNumber: string) => void;
  onChat: () => void;
  onAbsence: () => void;
  /** 42-band: «Natijalar va grafiklar» ekrani. */
  onCharts?: () => void;
  /** T-260: Diqqat kartasi va oxirgi test (`GET /guardian/home`); yuklanmagan/xato — bloklar chiqmaydi. */
  home?: GuardianHome;
  /** «bugun 20:00 gacha» uchun hozirgi vaqt. */
  nowMs: number;
  /** T-260: «Yangi natija» / oxirgi test → MG-03. */
  onResult?: (testId: string) => void;
}

function Tile({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-2xl bg-bg p-3">
      <span className="text-sm text-text-muted">{label}</span>
      <span className="text-2xl font-bold tabular-nums text-text">{value}</span>
      {extra}
    </div>
  );
}

function Trend({ delta }: { delta: number | null }) {
  if (!delta) return null;
  const up = delta > 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`flex items-center gap-1 text-sm ${up ? 'text-success' : 'text-danger'}`}>
      <Icon className="size-4" aria-hidden />
      {up ? s.up : s.down}
    </span>
  );
}

function Standing({ r }: { r: ChildResults }) {
  const st = r.standing;
  if (!st) return null;
  return (
    <div className="flex gap-2">
      {st.attendance !== null && (
        <Tile
          label={s.attendance}
          value={`${st.attendance}%`}
          extra={<Trend delta={st.attendanceDelta} />}
        />
      )}
      {st.tests !== null && <Tile label={s.tests} value={`${st.tests}%`} />}
    </div>
  );
}

/** Oxirgi 3 natija: baho yoki test, eng yangisi tepada. */
function lastThree(r: ChildResults) {
  return [
    ...r.grades.map((g) => ({
      id: g.id,
      title: t.student.gradeKinds[g.kind],
      date: g.date,
      value: g.value,
    })),
    ...r.tests.map((x) => ({ id: x.id, title: x.name, date: x.date, value: `${x.percent}%` })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 3);
}

function Grades({ r }: { r: ChildResults }) {
  const rows = lastThree(r);
  return (
    <section className="rounded-2xl bg-bg p-4">
      <h2 className="mb-1 text-sm font-semibold uppercase text-text-muted">{s.grades}</h2>
      {rows.length === 0 && <p className="py-2 text-lg text-text-muted">{s.noGrades}</p>}
      {rows.map((g) => (
        <div
          key={g.id}
          className="flex items-center justify-between border-t border-border/60 py-2.5 first-of-type:border-0"
        >
          <span className="flex flex-col">
            <span className="text-lg text-text">{g.title}</span>
            <span className="text-sm text-text-muted">{formatDateShort(g.date)}</span>
          </span>
          <span className="text-2xl font-bold tabular-nums text-text">{g.value}</span>
        </div>
      ))}
    </section>
  );
}

function Comment({ r }: { r: ChildResults }) {
  const c = r.comments[0];
  if (!c) return null;
  return (
    <section className="rounded-2xl bg-bg p-4">
      <h2 className="mb-1 text-sm font-semibold uppercase text-text-muted">{s.comment}</h2>
      <p className="text-lg leading-snug text-text">{c.text}</p>
      <p className="mt-1 text-sm text-text-muted">
        {c.teacher} · {formatDateShort(c.date)}
      </p>
    </section>
  );
}

function DebtRow({ debt, onPay }: { debt: bigint; onPay: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-danger-bg p-4">
      <span className="text-xl font-bold text-danger">
        {s.debtLine.replace('{amount}', formatMoney(debt))}
      </span>
      <button
        type="button"
        onClick={onPay}
        className="shrink-0 rounded-xl bg-danger px-4 py-2.5 text-lg font-semibold text-white"
      >
        {t.childHome.pay}
      </button>
    </div>
  );
}

/** T-529: toʻlangan oy; cheki boʻlsa bosiladi. */
function PaidLine({ child, onReceipt }: { child: ChildSummary } & Pick<Props, 'onReceipt'>) {
  const { paid } = child;
  if (!paid) return null;
  const { receiptNumber: no } = paid;
  return <PaidMonthsRow row={paid} onOpen={no && onReceipt ? () => onReceipt(no) : undefined} />;
}

/** Oʻrni/davomat, oxirgi onlayn test (T-260), baholar va ustoz izohi. */
function ResultBlocks(p: {
  r?: ChildResults;
  last?: GuardianLastTest | null;
  onResult: (testId: string) => void;
}) {
  const { r, last } = p;
  return (
    <>
      {r && <Standing r={r} />}
      {last && <LastTestCard test={last} onOpen={() => p.onResult(last.testId)} />}
      {r && <Grades r={r} />}
      {r && <Comment r={r} />}
    </>
  );
}

/**
 * MG-01 (42-band, Sanjar 2026-12-15): ota-ona uchun BITTA oddiy ekran — tab va menyu yoʻq,
 * katta yozuv. Bugun, oʻrni va davomat, oxirgi baholar, ustoz izohi, qarz, «Ustozga yozish».
 */
export function SimpleHomeView(p: Props) {
  const child = p.items.find((c) => c.id === p.selected) ?? p.items[0];
  if (!child)
    return <EmptyState title={t.childHome.noChildren} hint={t.childHome.noChildrenHint} />;
  const tabs = p.items.map((c) => ({ id: c.id, name: c.name.split(' ')[1] ?? c.name }));
  // Boshqa farzand tanlanib, yangisi hali yuklanmagan boʻlsa — eski farzand bloklari chiqmaydi.
  const home = p.home?.studentId === child.id ? p.home : undefined;
  const onResult = (id: string) => (p.onResult ? p.onResult(id) : p.onCharts?.());
  return (
    <main className="flex flex-col gap-3 p-3 pb-8">
      {p.items.length > 1 && (
        <ChildSwitcher
          items={tabs}
          selected={child.id}
          onSelect={p.onSelect}
          label={t.gtabs.home}
        />
      )}
      <h1 className="px-1 text-3xl font-bold text-text">{child.name}</h1>
      {home && (
        <AttentionCard
          items={home.attention}
          onPay={p.onPay}
          onAbsence={p.onCharts ?? p.onAbsence}
          onResult={onResult}
          onChat={p.onChat}
        />
      )}
      <TodayCard s={child.today} next={child.next} />
      <AbsenceButton label={s.absence} onClick={p.onAbsence} />
      <AssignedTestsCard home={home} nowMs={p.nowMs} />
      <ResultBlocks r={p.results} last={home?.lastTest} onResult={onResult} />
      {p.onCharts && (
        <button
          type="button"
          onClick={p.onCharts}
          className="flex items-center justify-center gap-2 rounded-2xl bg-bg py-3.5 text-lg font-semibold text-link"
        >
          <ChartLine className="size-6" aria-hidden />
          {s.charts}
        </button>
      )}
      <PaidLine child={child} onReceipt={p.onReceipt} />
      {child.debt !== null && child.debt > 0n && <DebtRow debt={child.debt} onPay={p.onPay} />}
      <button
        type="button"
        onClick={p.onChat}
        className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-xl font-bold text-primary-text"
      >
        <MessageCircle className="size-6" aria-hidden />
        {s.chat}
      </button>
    </main>
  );
}
