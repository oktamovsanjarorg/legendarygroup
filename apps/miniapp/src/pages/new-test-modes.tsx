import type { TestAudienceOptions } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { Segmented } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useCreateTest } from '../data/tests.js';
import { TestCreateView } from '../screens/teacher/test-create.js';
import { useMe } from '../session/session.js';
import { useOnline } from '../use-online.js';
import { isStaffRole, NewTestEditor, type TestStep } from './new-test-editor.js';
import { WriteTest } from './teacher-question-import.js';
import { useOpenScores } from './teacher-tests.js';

type Mode = 'file' | 'write' | 'paper';

interface Props {
  options: TestAudienceOptions;
  step?: TestStep | undefined;
  group?: string | undefined;
  mode?: 'write' | 'paper' | undefined;
  /** Dars ichidan ochilgan qogʻoz test — dars kuni. */
  date?: string | undefined;
}

/** Savolli test — ustozda; qogʻoz test — ustoz yoki `test.manage` ruxsati bor xodim. */
function useModes(groups: number): Mode[] {
  const me = useMe();
  const staff = isStaffRole(me.activeRole);
  const paper = groups > 0 && (!staff || me.permissions.includes('test.manage'));
  return [
    'file',
    ...(!staff && groups > 0 ? ['write' as const] : []),
    ...(paper ? ['paper' as const] : []),
  ];
}

/** «Qogʻozda»: nom, sana, maks. ball, guruh — saqlangach ball kiritish ochiladi (FR-GRD-3). */
function PaperTest({ options, group, date, tabs }: Props & { tabs: React.ReactNode }) {
  const clock = useClock();
  const online = useOnline();
  const openScores = useOpenScores();
  const { groups } = options;
  const [picked, setPicked] = useState(
    () =>
      groups.find((g) => g.id === group)?.id ??
      (groups.length === 1 ? groups[0]?.id : null) ??
      null,
  );
  const create = useCreateTest(picked ?? '');
  return (
    <TestCreateView
      tabs={tabs}
      groups={groups}
      groupId={picked}
      onGroup={setPicked}
      defaultDate={date ?? clock.today()}
      creating={create.isPending}
      error={create.error ? errorText(create.error) : undefined}
      onSubmit={(test) =>
        picked &&
        online &&
        !create.isPending &&
        create.mutate(
          { ...test, sections: [] },
          { onSuccess: (x) => openScores(picked, x.id, true) },
        )
      }
    />
  );
}

/** «Yangi test» (T-612): Fayldan · Yozaman · Qogʻozda — avval besh alohida sahifa edi. */
export function NewTestModes(p: Props) {
  const navigate = useNavigate();
  const modes = useModes(p.options.groups.length);
  const mode: Mode = p.mode && modes.includes(p.mode) ? p.mode : 'file';
  const tabs = modes.length > 1 && (
    <Segmented
      label={t.newTest.mode}
      value={mode}
      options={modes.map((value) => ({ value, label: t.newTest.modes[value] }))}
      onChange={(next) =>
        void navigate({
          to: '/tests/new',
          search: {
            ...(p.group ? { group: p.group } : {}),
            ...(next === 'file' ? {} : { mode: next }),
            ...(p.date ? { date: p.date } : {}),
          },
          replace: true,
        })
      }
    />
  );
  if (mode === 'paper') return <PaperTest {...p} tabs={tabs} />;
  if (mode === 'write')
    return <WriteTest groups={p.options.groups} groupId={p.group} tabs={tabs} />;
  return (
    <NewTestEditor options={p.options} step={p.step} groupId={p.group} tabs={tabs || undefined} />
  );
}
