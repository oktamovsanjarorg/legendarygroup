import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { EMPTY_TEST, type NewTestForm, nextStep } from '../../data/new-test-form.js';
import { audienceCount, type Whom, whomNames } from '../../data/test-whom.js';
import { OfflineFrame, stateStories, TabRoot } from '../story-kit.js';
import { NewTestView } from './new-test.js';
import { TestsHomeView } from './tests-home.js';
import { TEST_ITEMS, TESTS_NOW, WHOM_OPTIONS } from './tests-mock.js';
import { PickStudentsView, WhomView } from './whom.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-07, MT-12 Testlar (T-535)' };
export default meta;
type Story = StoryObj<typeof meta>;

const home = { tests: TEST_ITEMS, nowMs: TESTS_NOW, onNew: noop, onOpen: noop };
const TWO: Whom = { kind: 'some', groupIds: ['g1', 'g2'], studentIds: [] };

function Form({ initial, whom = TWO }: { initial: Partial<NewTestForm>; whom?: Whom }) {
  const [form, setForm] = useState<NewTestForm>({ ...EMPTY_TEST, ...initial });
  const audience = audienceCount(whom, WHOM_OPTIONS);
  return (
    <NewTestView
      form={form}
      onForm={(patch) => setForm((f) => ({ ...f, ...patch }))}
      file={{ kind: 'ready', name: 'Kasrlar.pdf' }}
      onPickFile={noop}
      whom={whom}
      names={whomNames(whom, WHOM_OPTIONS)}
      audience={audience}
      next={nextStep({ form, file: 'ready', whom, audience, nowMs: TESTS_NOW })}
      nowMs={TESTS_NOW}
      saving={false}
      dirty={false}
      errors={[]}
      onWhom={noop}
      onSubmit={noop}
    />
  );
}

function Pick({ students, initial = TWO }: { students?: boolean; initial?: Whom }) {
  const [whom, setWhom] = useState(initial);
  const common = { options: WHOM_OPTIONS, whom, onChange: setWhom, onDone: noop };
  return students ? <PickStudentsView {...common} /> : <WhomView {...common} onStudents={noop} />;
}

export const List: Story = {
  tags: ['primary'],
  render: () => (
    <TabRoot active="/tests">
      <TestsHomeView {...home} />
    </TabRoot>
  ),
};
export const Group: Story = {
  render: () => (
    <TestsHomeView
      {...home}
      tests={TEST_ITEMS.slice(0, 1)}
      groupName="9-A matematika"
      onWriteQuestions={noop}
      onPaperScores={noop}
    />
  ),
};
export const Empty: Story = {
  render: () => (
    <TabRoot active="/tests">
      <TestsHomeView {...home} tests={[]} />
    </TabRoot>
  ),
};
export const NewTest: Story = {
  tags: ['primary'],
  render: () => (
    <Form
      initial={{
        title: '5-mavzu: kasrlar',
        answers: '1a 2c 3b 4d 5a 6a 7b 8c 9d 10b 11a 12c 13d 14b 15a 16c 17b 18d 19a 20c',
      }}
    />
  ),
};
export const NewTestMissing: Story = {
  render: () => <Form initial={{ title: '5-mavzu: kasrlar', answers: '1a 2c 5a 9x' }} />,
};
export const Whom_Groups: Story = { tags: ['primary'], render: () => <Pick /> };
export const Whom_Students: Story = { render: () => <Pick students /> };
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <TestsHomeView {...home} />
    </OfflineFrame>
  ),
};
