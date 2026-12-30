import { miniappMessages as t, monthName } from '@lg/i18n';
import { ChildSwitcher, type ChildTab, HeroCard } from '@lg/ui-tg';
import { cameRate, type ChildCharts, type MonthMarks } from '../../data/child-charts.js';
import { pctText } from '../../data/results-format.js';
import { AttendanceSection, ChartSection, ResultsGrid } from '../common/progress-cards.js';
import { type TeacherComment, TeacherComments } from '../common/teacher-comments.js';
import { OralCard } from './oral-card.js';

const r = t.results;

export interface ChildResults {
  /** Faqat `parent` ko'rinishdagi izohlar (02 §3 — ichki izoh ota-onaga yo'q), yangisidan. */
  comments: readonly TeacherComment[];
  /** Testlar oʻrtachasi, %; test yoʻq — `null`. Oʻrin (reyting) ota-onaga berilmaydi (Q-42). */
  tests: number | null;
  /** 42-band: darsma-dars davomat, baholar va testlar. */
  charts: ChildCharts;
  /** Belgilar olingan guruh. */
  groupId?: string | undefined;
}

interface Props {
  childTabs: readonly ChildTab[];
  selected: string;
  onSelect: (id: string) => void;
  data: ChildResults;
  month: MonthMarks | null;
}

function Hero({ data }: { data: ChildResults }) {
  const { came, counted } = data.charts;
  return (
    <HeroCard
      cells={[
        {
          key: 'attendance',
          value: pctText(cameRate(data.charts)),
          label:
            counted > 0
              ? r.heroLessons.replace('{came}', String(came)).replace('{all}', String(counted))
              : r.heroAttendance,
        },
        { key: 'tests', value: pctText(data.tests), label: r.heroTests },
      ]}
    />
  );
}

/** MG-02 Natijalar (T-564): davomat va test foizi, oy kunlari, bitta grafik, ustoz izohlari. */
export function ResultsView(p: Props) {
  const { data, month } = p;
  const name = p.childTabs.find((c) => c.id === p.selected)?.name;
  return (
    <main className="flex flex-col gap-5 px-3.5 pt-3 pb-6 desk:@container">
      <div className="flex flex-col gap-3.5">
        <ChildSwitcher
          items={p.childTabs}
          selected={p.selected}
          onSelect={p.onSelect}
          label={t.childHome.children}
        />
        <header className="px-1">
          <h1 className="text-2xl font-bold text-text">{r.title}</h1>
          <p className="text-[15px] break-words text-text-muted">{name}</p>
        </header>
        <Hero data={data} />
      </div>
      <ResultsGrid
        attendance={
          <AttendanceSection
            title={r.attendanceTitle}
            note={month ? monthName(month.month) : undefined}
            month={month}
            missedInRow={data.charts.missedInRow}
          />
        }
        chart={<ChartSection c={data.charts} />}
        rest={
          <>
            <OralCard items={data.charts.oral} />
            <TeacherComments comments={data.comments} />
          </>
        }
      />
    </main>
  );
}
