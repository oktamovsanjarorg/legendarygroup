import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FamilyLesson } from '../../data/family-lessons.js';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { type GuardianHomeProps, GuardianHomeView } from './home.js';
import {
  CHILDREN,
  HOME,
  HOME_NEWS,
  LESSON_TODAY,
  MONTH,
  NOW_MS,
  RESULTS,
  RESULTS_EMPTY,
  TODAY,
} from './mock.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ota-ona/MG-01 Bosh sahifa' };
export default meta;
type Story = StoryObj<typeof meta>;

const view = (over: Partial<GuardianHomeProps> = {}) => (
  <GuardianHomeView
    items={CHILDREN.slice(0, 1)}
    selected="c1"
    today={TODAY}
    nowMs={NOW_MS}
    results={RESULTS}
    month={MONTH}
    home={HOME}
    onSelect={noop}
    onPay={noop}
    onReceipt={noop}
    onPayments={noop}
    onChat={noop}
    onAbsence={noop}
    onResults={noop}
    onSchedule={noop}
    onSettings={noop}
    onTest={noop}
    {...over}
  />
);
const withLessons = (...lessons: FamilyLesson[]) =>
  view({ items: CHILDREN.slice(0, 1).map((c) => ({ ...c, lessons })) });

/** Bitta farzand, qarzi bor, bugungi dars tugagan. */
export const Default: Story = { tags: ['primary'], render: () => view() };
/** Ikki farzand — tepada almashtirgich. */
export const TwoChildren: Story = { render: () => view({ items: CHILDREN }) };
/** Ikkinchi farzand: oldindan toʻlangan, bugun darsi yoʻq — koʻk kartada keyingi dars. */
export const NoDebt: Story = {
  render: () =>
    view({ items: CHILDREN, selected: 'c2', results: RESULTS_EMPTY, month: null, home: undefined }),
};
export const LessonNow: Story = { render: () => withLessons(LESSON_TODAY.now) };
export const LessonAhead: Story = { render: () => withLessons(LESSON_TODAY.ahead) };
export const Came: Story = { render: () => withLessons(LESSON_TODAY.present) };
export const Late: Story = { render: () => withLessons(LESSON_TODAY.late) };
export const Absent: Story = { render: () => withLessons(LESSON_TODAY.absent) };
export const NoLessons: Story = { render: () => withLessons() };
/** Yangiliklar: kelmadi, yangi natija, markaz javobi. */
export const News: Story = { render: () => view({ home: HOME_NEWS }) };
export const Empty: Story = { render: () => view({ items: [], selected: '' }) };
export const Offline: Story = { render: () => <OfflineFrame>{view()}</OfflineFrame> };
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
