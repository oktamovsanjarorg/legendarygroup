import type { GuardianHome } from '@lg/contracts';
import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import { ChildSwitcher, EmptyState, type QuickAction, QuickActions } from '@lg/ui-tg';
import { CalendarDays, CalendarX2, ChartColumn, MessageCircle, Settings2 } from 'lucide-react';
import type { MonthMarks } from '../../data/child-charts.js';
import { type ChildSummary, monthText, todayLesson } from '../../data/child-home.js';
import { DeskColumns } from '../common/desk-columns.js';
import { AttendanceSection } from '../common/progress-cards.js';
import { TeacherComments } from '../common/teacher-comments.js';
import { StudentPayments } from '../staff/student-numbers.js';
import { DebtCard, GradesSection, NewsSection, TestsSection, TodayCard } from './home-parts.js';
import type { ChildResults } from './results.js';

const h = t.childHome;

export interface GuardianHomeProps {
  items: readonly ChildSummary[];
  selected: string;
  onSelect: (id: string) => void;
  /** `YYYY-MM-DD` — bugungi kun. */
  today: string;
  /** «bugun 20:00 gacha» uchun hozirgi vaqt. */
  nowMs: number;
  /** Tanlangan farzand natijalari; yuklanmagan yoki xato — boʻlimlar chiqmaydi. */
  results?: ChildResults | undefined;
  /** Oy davomati belgilari (`results` bilan birga). */
  month?: MonthMarks | null | undefined;
  /** T-260: yangiliklar va testlar (`GET /guardian/home`). */
  home?: GuardianHome | undefined;
  onPay: () => void;
  /** T-529: toʻlangan oyning cheki (MG-05a). */
  onReceipt: (receiptNumber: string) => void;
  onPayments: () => void;
  onChat: () => void;
  onAbsence: () => void;
  onResults: () => void;
  onSchedule: () => void;
  onSettings: () => void;
  /** Test natijasi (MG-03). */
  onTest: (testId: string) => void;
}

function Header({ child, onSettings }: { child: ChildSummary; onSettings: () => void }) {
  return (
    <header className="flex items-start gap-3 pl-1">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl leading-tight font-bold break-words text-text">{child.name}</h1>
        <p className="mt-0.5 text-[15px] break-words text-text-muted">{child.about}</p>
      </div>
      <button
        type="button"
        aria-label={t.settings.title}
        onClick={onSettings}
        className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-bg text-text transition-colors hover:bg-surface-alt active:bg-surface-alt"
      >
        <Settings2 className="size-5" aria-hidden />
      </button>
    </header>
  );
}

const actionsOf = (p: GuardianHomeProps): QuickAction[] => [
  {
    key: 'absence',
    label: h.actions.absence,
    icon: CalendarX2,
    tone: 'red',
    onClick: p.onAbsence,
  },
  { key: 'chat', label: h.actions.chat, icon: MessageCircle, tone: 'violet', onClick: p.onChat },
  {
    key: 'results',
    label: h.actions.results,
    icon: ChartColumn,
    tone: 'teal',
    onClick: p.onResults,
  },
  {
    key: 'schedule',
    label: h.actions.schedule,
    icon: CalendarDays,
    tone: 'blue',
    onClick: p.onSchedule,
  },
];

/** Yangiliklar: qarz oʻz kartasida, bugun kelmagani esa koʻk kartada aytilgan boʻlsa takrorlanmaydi. */
function newsOf(home: GuardianHome, child: ChildSummary, today: string) {
  const shown = todayLesson(child.lessons, today)?.mark?.status === 'absent';
  return home.attention
    .filter((x) => x.kind !== 'debt')
    .filter((x) => !(shown && x.kind === 'absent_today'));
}

function MonthAttendance({ month, missedInRow }: { month: MonthMarks; missedInRow: number }) {
  return (
    <AttendanceSection
      title={h.monthAttendance.replace('{month}', capitalize(monthName(month.month)))}
      month={month}
      {...monthText(month.days)}
      missedInRow={missedInRow}
      quiet
    />
  );
}

/** Davomat, baholar, testlar, ustoz izohi va toʻlovlar. */
function Sections(p: GuardianHomeProps & { child: ChildSummary }) {
  const { child, results: r, home } = p;
  const receipt = child.paid?.receiptNumber;
  const news = home ? newsOf(home, child, p.today) : [];
  // Yangi natija yuqorida aytilgan boʻlsa, «Test» boʻlimida takrorlanmaydi.
  const isNew = news.some((x) => x.kind === 'new_result' && x.testId === home?.lastTest?.testId);
  return (
    <div className="pt-1 desk:pt-0">
      <DeskColumns
        left={
          <>
            <NewsSection
              items={news}
              onAbsence={p.onResults}
              onResult={p.onTest}
              onChat={p.onChat}
            />
            {r && p.month && <MonthAttendance month={p.month} missedInRow={r.charts.missedInRow} />}
            {r && <GradesSection c={r.charts} tests={r.tests} />}
          </>
        }
        right={
          <>
            {home && (
              <TestsSection
                assigned={home.assignedTests ?? []}
                last={isNew ? null : home.lastTest}
                nowMs={p.nowMs}
                onResult={p.onTest}
              />
            )}
            {r && <TeacherComments comments={r.comments.slice(0, 1)} />}
            <StudentPayments
              months={child.months}
              paid={child.paid}
              onMonth={p.onPayments}
              onReceipt={receipt ? () => p.onReceipt(receipt) : undefined}
            />
          </>
        }
      />
    </div>
  );
}

/**
 * MG-01 (T-564, Sanjar 2026-12-29): ota-ona uchun BITTA ekran, pastki menyu yoʻq. Bugungi dars,
 * qarz (bir marta), toʻrtta ish, davomat, baho, test, ustoz izohi, toʻlovlar. Oʻrin (reyting) yoʻq.
 */
export function GuardianHomeView(p: GuardianHomeProps) {
  const child = p.items.find((c) => c.id === p.selected) ?? p.items[0];
  if (!child) return <EmptyState title={h.noChildren} hint={h.noChildrenHint} />;
  // Boshqa farzand tanlanib, yangisi hali yuklanmagan boʻlsa — eski farzandniki chiqmaydi.
  const home = p.home?.studentId === child.id ? p.home : undefined;
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-8 desk:gap-5 desk:@container">
      <ChildSwitcher items={p.items} selected={child.id} onSelect={p.onSelect} label={h.children} />
      <Header child={child} onSettings={p.onSettings} />
      <div className="flex flex-col gap-3.5 @2xl:grid @2xl:auto-cols-fr @2xl:grid-flow-col desk:gap-5">
        <TodayCard lessons={child.lessons} today={p.today} onClick={p.onSchedule} />
        {child.debt !== null && child.debt > 0n && (
          <DebtCard debt={child.debt} owed={child.owed} today={p.today} onPay={p.onPay} />
        )}
      </div>
      <QuickActions items={actionsOf(p)} oneRow />
      <Sections {...p} child={child} home={home} />
    </main>
  );
}
