import type { GuardianAssignedTest, GuardianAttention, GuardianLastTest } from '@lg/contracts';
import { scoreText, formatDate, formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  type ChipTone,
  KpiTile,
  ListItem,
  NowCard,
  Section,
  SectionTitle,
  StatusChip,
  ToneIcon,
} from '@lg/ui-tg';
import { CalendarX2, ClipboardCheck, MessageCircle, Trophy } from 'lucide-react';
import type { ChildCharts } from '../../data/child-charts.js';
import { type Owed, owedText, todayLesson } from '../../data/child-home.js';
import { currentLesson, type FamilyLesson } from '../../data/family-lessons.js';
import { decimalText, pctText } from '../../data/results-format.js';
import { untilText } from '../../data/test-when.js';
import { atTashkent } from '../../data/time.js';
import { dot, LessonCard } from '../common/lesson-card.js';

const h = t.childHome;
const s = t.simpleHome;
const a = t.attention;

/** Bugungi dars holati: davomat belgisi, boʻlmasa dars qaysi paytda ekani. */
function todayText(l: FamilyLesson): { title: string; subtitle: string } {
  const place = dot(l.group, l.room);
  if (l.mark?.status === 'late')
    return {
      title: h.todayLate,
      subtitle: dot(
        l.mark.lateMinutes ? h.lateMinutes.replace('{n}', String(l.mark.lateMinutes)) : null,
        place,
      ),
    };
  if (l.mark) return { title: h.marks[l.mark.status], subtitle: place };
  if (l.phase === 'past') return { title: h.todayDone, subtitle: h.notMarked };
  return { title: l.phase === 'now' ? h.todayNow : h.todayAhead, subtitle: place };
}

/** Koʻk karta: bugungi dars va davomati; bugun dars boʻlmasa — keyingisi. */
export function TodayCard(p: {
  lessons: readonly FamilyLesson[];
  today: string;
  onClick: () => void;
}) {
  const l = todayLesson(p.lessons, p.today);
  if (l)
    return (
      <NowCard
        label={t.familyLessons.todayTitle}
        when={`${l.start}–${l.end}`}
        {...todayText(l)}
        onClick={p.onClick}
      />
    );
  const next = currentLesson(p.lessons);
  if (next) return <LessonCard l={next} today={p.today} onClick={p.onClick} />;
  return (
    <p className="rounded-[20px] bg-bg px-4 py-4 text-base text-text-muted">{h.todayNoLesson}</p>
  );
}

/** Qarz — faqat shu yerda, «Toʻlash» yonida. */
export function DebtCard(p: { debt: bigint; owed: Owed | null; today: string; onPay: () => void }) {
  return (
    <section
      aria-label={h.debt}
      className="flex items-center justify-between gap-3 rounded-[20px] bg-danger-bg px-4 py-3.5"
    >
      <div className="min-w-0">
        <p className="text-[22px] leading-tight font-bold text-danger tabular-nums">
          {formatMoney(p.debt)}
        </p>
        {p.owed && <p className="mt-0.5 text-sm text-danger">{owedText(p.owed, p.today)}</p>}
      </div>
      <button
        type="button"
        onClick={p.onPay}
        className="min-h-11 shrink-0 rounded-[14px] bg-danger px-4 text-base font-semibold text-bg transition-opacity hover:opacity-90 active:opacity-85"
      >
        {h.pay}
      </button>
    </section>
  );
}

export interface NewsActions {
  onAbsence: () => void;
  onResult: (testId: string) => void;
  onChat: () => void;
}

type News = Exclude<GuardianAttention, { kind: 'debt' }>;

function newsRow(item: News, p: NewsActions) {
  switch (item.kind) {
    case 'absent_today':
      return {
        icon: <ToneIcon icon={CalendarX2} tone="red" />,
        title: a.absentToday,
        subtitle: item.groupName,
        onClick: p.onAbsence,
      };
    case 'new_result':
      return {
        icon: <ToneIcon icon={Trophy} tone="green" />,
        title: a.newResult.replace('{title}', item.title),
        subtitle: pctText(item.percent),
        onClick: () => p.onResult(item.testId),
      };
    case 'center_reply':
      return {
        icon: <ToneIcon icon={MessageCircle} tone="violet" />,
        title: a.centerReply,
        subtitle: item.text ?? undefined,
        onClick: p.onChat,
      };
  }
}

/** Yangi xabarlar (T-260): kelmadi, yangi natija, markaz javobi — boʻlsa. Qarz oʻz kartasida. */
export function NewsSection({ items, ...p }: { items: readonly News[] } & NewsActions) {
  if (items.length === 0) return null;
  return (
    <Section title={a.title}>
      {items.map((item) => {
        const { icon, ...row } = newsRow(item, p);
        return <ListItem key={item.kind} before={icon} chevron {...row} />;
      })}
    </Section>
  );
}

/** «Baholari»: oxirgi uy vazifasi bahosi (boʻlmasa — faollik) va test oʻrtachasi. */
export function GradesSection({ c, tests }: { c: ChildCharts; tests: number | null }) {
  const last = c.grades.at(-1) ?? c.activity.at(-1);
  if (!last && tests === null)
    return (
      <Section title={s.grades}>
        <ListItem title={<span className="font-normal text-text-muted">{s.noGrades}</span>} />
      </Section>
    );
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{s.grades}</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <KpiTile
          value={last?.value ? decimalText(last.value) : '—'}
          label={s.lastGrade}
          note={
            last?.value
              ? formatDate(atTashkent(last.date, '12:00'), { withYear: false })
              : undefined
          }
        />
        <KpiTile
          value={pctText(tests)}
          label={s.tests}
          note={c.testCount > 0 ? s.testCount.replace('{n}', String(c.testCount)) : undefined}
        />
      </div>
    </section>
  );
}

const STATUS: Record<GuardianAssignedTest['status'], { tone: ChipTone; text: string }> = {
  not_started: { tone: 'warning', text: s.testNotStarted },
  in_progress: { tone: 'info', text: s.testInProgress },
  done: { tone: 'success', text: s.testDone },
};

const Pct = ({ v }: { v: number }) => (
  <b className="text-[17px] text-text tabular-nums">{pctText(v)}</b>
);

/** «Test»: ochiq testlar — ishladimi (T-535, javoblar koʻrinmaydi) va oxirgi natija (T-260, oʻrinsiz). */
export function TestsSection(p: {
  assigned: readonly GuardianAssignedTest[];
  last: GuardianLastTest | null;
  nowMs: number;
  onResult: (testId: string) => void;
}) {
  const { last } = p;
  // Oxirgi natija shu ochiq testniki boʻlsa — bitta qatorda, bali bilan.
  const assigned = p.assigned.filter((x) => x.testId !== last?.testId);
  if (assigned.length === 0 && !last) return null;
  return (
    <Section title={s.test}>
      {assigned.map((x) => (
        <ListItem
          key={x.testId}
          before={<ToneIcon icon={ClipboardCheck} tone="violet" />}
          title={x.title}
          subtitle={dot(
            t.testsHub.questions.replace('{n}', String(x.questionCount)),
            x.closesAt && untilText(x.closesAt, p.nowMs),
          )}
          after={<StatusChip tone={STATUS[x.status].tone}>{STATUS[x.status].text}</StatusChip>}
        />
      ))}
      {last && (
        <ListItem
          before={<ToneIcon icon={ClipboardCheck} tone="blue" />}
          title={last.title}
          subtitle={
            last.groupAverage === null
              ? s.lastTest
              : s.groupAverage.replace('{n}', scoreText(last.groupAverage))
          }
          after={<Pct v={last.percent} />}
          chevron
          onClick={() => p.onResult(last.testId)}
        />
      )}
    </Section>
  );
}
