import type { TeacherTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  FilterBar,
  FilterSelect,
  type IconTone,
  ListItem,
  Pills,
  RowButton,
  Section,
} from '@lg/ui-tg';
import { ClipboardCheck, FileUp, ListChecks, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { groupsOf, testSections, testTones } from '../../data/test-list.js';
import {
  FinishedRow,
  NoScoresRow,
  RunningCard,
  RunningRow,
  ScheduledRow,
  submittedText,
  UnsentRow,
} from './tests-rows.js';

const h = t.testsHub;

interface Props {
  tests: readonly TeacherTestItem[];
  nowMs: number;
  /** Bitta guruh ichida ochilgan boʻlsa — guruh nomi. */
  groupName?: string;
  /** Direktor va administratorda guruh boʻyicha tanlash. */
  groupFilter?: boolean;
  onNew: () => void;
  onOpen: (test: TeacherTestItem) => void;
  /** Faqat guruh ichida: savollarni yozish/yuklash va qogʻoz test ballari. */
  onWriteQuestions?: () => void;
  onPaperScores?: () => void;
}

type Filter = 'all' | 'open' | 'done';
type ListsProps = Pick<Props, 'tests' | 'nowMs' | 'onOpen'> & {
  tone: (x: TeacherTestItem) => IconTone;
};

const rest = (tests: readonly TeacherTestItem[]) => tests.slice(1);

/** Hozir ishlanayotganlar: eng oldin tugaydigani koʻk kartada, qolgani roʻyxatda. */
function Running(p: ListsProps) {
  const { running } = testSections(p.tests);
  const [first] = running;
  if (!first) return null;
  return (
    <>
      <RunningCard test={first} {...p} />
      {running.length > 1 && (
        <Section title={h.otherOpen}>
          {rest(running).map((x) => (
            <RunningRow key={x.id} test={x} {...p} />
          ))}
        </Section>
      )}
    </>
  );
}

/** Ustozning ishi kutayotgan testlar: vaqti kelmagan, balli yozilmagan, yuborilmagan. */
function Waiting(p: ListsProps) {
  const s = testSections(p.tests);
  return (
    <>
      {s.noScores.length > 0 && (
        <Section title={h.noScores}>
          {s.noScores.map((x) => (
            <NoScoresRow key={x.id} test={x} {...p} />
          ))}
        </Section>
      )}
      {s.unsent.length > 0 && (
        <Section title={h.unsent}>
          {s.unsent.map((x) => (
            <UnsentRow key={x.id} test={x} {...p} />
          ))}
        </Section>
      )}
      {s.scheduled.length > 0 && (
        <Section title={h.scheduled}>
          {s.scheduled.map((x) => (
            <ScheduledRow key={x.id} test={x} {...p} />
          ))}
        </Section>
      )}
    </>
  );
}

function Finished(p: ListsProps) {
  const { finished } = testSections(p.tests);
  if (finished.length === 0) return null;
  return (
    <Section title={h.finished} note={h.average}>
      {finished.map((x) => (
        <FinishedRow key={x.id} test={x} {...p} />
      ))}
    </Section>
  );
}

function OtherWays({
  onWriteQuestions,
  onPaperScores,
}: Pick<Props, 'onWriteQuestions' | 'onPaperScores'>) {
  if (!onWriteQuestions && !onPaperScores) return null;
  return (
    <Section title={h.otherWays}>
      {onWriteQuestions && (
        <ListItem
          before={<FileUp className="size-5" aria-hidden />}
          title={h.writeQuestions}
          subtitle={h.writeQuestionsHint}
          chevron
          onClick={onWriteQuestions}
        />
      )}
      {onPaperScores && (
        <ListItem
          before={<ListChecks className="size-5" aria-hidden />}
          title={h.paperScores}
          subtitle={h.paperScoresHint}
          chevron
          onClick={onPaperScores}
        />
      )}
    </Section>
  );
}

const Hint = ({ title, text }: { title: string; text?: string }) => (
  <div className="px-6 py-10 text-center">
    <p className="text-lg font-semibold text-text">{title}</p>
    {text && <p className="mt-1 text-base text-text-muted">{text}</p>}
  </div>
);

const Header = ({ groupName, onNew }: Pick<Props, 'groupName' | 'onNew'>) => (
  <header className="flex items-center justify-between gap-3 pl-1">
    <div className="min-w-0">
      <h1 className="text-2xl font-bold text-text">{h.title}</h1>
      {groupName && <p className="text-[15px] break-words text-text-muted">{groupName}</p>}
    </div>
    <RowButton onClick={onNew}>
      <span className="flex items-center gap-1.5 text-[15px]">
        <Plus className="size-5" aria-hidden />
        {h.new}
      </span>
    </RowButton>
  </header>
);

const ALL_GROUPS = 'all';

/** Holat tugmalari va (xodimda) guruh tanlash. */
function Filters(p: {
  all: readonly TeacherTestItem[];
  shown: readonly TeacherTestItem[];
  filter: Filter;
  onFilter: (f: Filter) => void;
  group: string;
  onGroup?: ((id: string) => void) | undefined;
}) {
  const { running, finished } = testSections(p.shown);
  const groups = groupsOf(p.all);
  return (
    <FilterBar label={h.filter}>
      <Pills
        label={h.filter}
        value={p.filter}
        onChange={p.onFilter}
        options={[
          { value: 'all', label: h.all },
          { value: 'open', label: h.open.replace('{n}', String(running.length)) },
          { value: 'done', label: h.done.replace('{n}', String(finished.length)) },
        ]}
      />
      {p.onGroup && groups.length > 1 && (
        <FilterSelect
          label={h.group}
          icon={Users}
          value={p.group}
          defaultValue={ALL_GROUPS}
          options={[
            { value: ALL_GROUPS, label: h.allGroups },
            ...groups.map((g) => ({ value: g.id, label: g.name })),
          ]}
          onChange={p.onGroup}
        />
      )}
    </FilterBar>
  );
}

/** MT-07 «Testlar» (T-535, T-555): hamma guruhlar bitta roʻyxatda; guruh sahifasida — shu guruhniki. */
export function TestsHomeView(p: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [group, setGroup] = useState(ALL_GROUPS);
  const shown =
    group === ALL_GROUPS ? p.tests : p.tests.filter((x) => x.groups.some((g) => g.id === group));
  const s = testSections(shown);
  const empty = { all: shown, open: s.running, done: s.finished }[filter].length === 0;
  const lists = { tests: shown, nowMs: p.nowMs, onOpen: p.onOpen, tone: testTones(p.tests) };
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6">
      <Header groupName={p.groupName} onNew={p.onNew} />
      {p.tests.length === 0 ? (
        <Hint title={h.empty} text={h.emptyHint} />
      ) : (
        <>
          <Filters
            all={p.tests}
            shown={shown}
            filter={filter}
            onFilter={setFilter}
            group={group}
            onGroup={p.groupFilter ? setGroup : undefined}
          />
          {empty && <Hint title={h.emptyFilter} />}
          {filter !== 'done' && <Running {...lists} />}
          {filter === 'all' && <Waiting {...lists} />}
          {filter !== 'open' && <Finished {...lists} />}
        </>
      )}
      <OtherWays onWriteQuestions={p.onWriteQuestions} onPaperScores={p.onPaperScores} />
    </main>
  );
}

/** «Bugun»dagi «Testlar»: hozir ishlanayotganlar va «Yangi test» (T-535). */
export function TodayTestsSection(p: {
  tests: readonly TeacherTestItem[];
  onOpen: (x: TeacherTestItem) => void;
  onNew: () => void;
}) {
  return (
    <Section title={h.title}>
      {p.tests.map((x) => (
        <ListItem
          key={x.id}
          before={<ClipboardCheck className="size-5 text-success" aria-hidden />}
          title={x.title}
          subtitle={submittedText(x)}
          chevron
          onClick={() => p.onOpen(x)}
        />
      ))}
      <ListItem
        before={<Plus className="size-5 text-link" aria-hidden />}
        title={<span className="font-semibold text-link">{h.new}</span>}
        onClick={p.onNew}
      />
    </Section>
  );
}
