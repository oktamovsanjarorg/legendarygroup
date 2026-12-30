import { miniappMessages as t, monthName } from '@lg/i18n';
import { HeroCard } from '@lg/ui-tg';
import { pctText } from '../../data/results-format.js';
import type { StudentStats } from '../../data/student-numbers.js';
import {
  AttendanceSection,
  ChartSection,
  ResultsGrid,
  sinceMonth,
} from '../common/progress-cards.js';
import { OralCard } from '../guardian/oral-card.js';

const sp = t.studentPanel;

function Hero({ s }: { s: StudentStats }) {
  const { rank } = s;
  return (
    <HeroCard
      cells={[
        {
          key: 'rank',
          value: rank ? sp.place.replace('{n}', String(rank.place)) : '—',
          label: rank ? sp.placeOf.replace('{n}', String(rank.of)) : sp.placeNone,
        },
        { key: 'attendance', value: pctText(s.attendance), label: sp.heroAttendance },
      ]}
    />
  );
}

/** M-STU-03 Natijalarim (T-564): oʻrni va davomati, oy kunlari, bitta grafik, savol-javob. */
export function StudentResultsView({ stats: s }: { stats: StudentStats }) {
  const c = s.charts;
  return (
    <main className="flex flex-col gap-5 px-3.5 pt-3 pb-6 desk:@container">
      <div className="flex flex-col gap-3.5">
        <h1 className="px-1 text-2xl font-bold text-text">{sp.resultsTitle}</h1>
        <Hero s={s} />
      </div>
      <ResultsGrid
        attendance={
          <AttendanceSection
            title={t.results.attendanceTitle}
            note={s.month ? monthName(s.month.month) : undefined}
            month={s.month}
            headline={
              c.counted > 0
                ? sp.cameOf.replace('{all}', String(c.counted)).replace('{came}', String(c.came))
                : undefined
            }
            hint={[sinceMonth(c), pctText(s.attendance)].filter(Boolean).join(', ')}
            missedInRow={c.missedInRow}
          />
        }
        chart={<ChartSection c={c} />}
        rest={<OralCard items={c.oral} />}
      />
    </main>
  );
}
