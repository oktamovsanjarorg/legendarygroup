import type { GroupTeacher } from '@lg/contracts';
import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section, Segmented, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { RadioRows } from './pick-kit.js';
import { StartDateRow } from './start-date-row.js';

const c = t.staffGroups;

type Role = 'main' | 'assistant';

export interface GroupTeacherViewProps {
  groupName: string;
  /** `groups` — nechta guruhning asosiy ustozi. */
  teachers: readonly { id: string; name: string; groups: number }[];
  mainTeacherId: string | null;
  /** Hozirgi va boʻlajak yordamchilar. */
  assistants: readonly GroupTeacher[];
  from: string;
  today: string;
  saving: boolean;
  onSave: (v: { teacherId: string; role: Role; from: string }) => void;
  onEndAssistant: (assignmentId: string) => void;
}

/** Yordamchilar: ochiq muddatlisini chiqarish mumkin. */
function Assistants(p: Pick<GroupTeacherViewProps, 'assistants' | 'onEndAssistant' | 'today'>) {
  const [ending, setEnding] = useState<GroupTeacher | null>(null);
  if (p.assistants.length === 0) return null;
  return (
    <Section title={c.assistants}>
      {p.assistants.map((x) => (
        <ListItem
          key={x.id}
          before={<Avatar name={x.fullName} colorKey={x.teacherId} />}
          title={x.fullName}
          subtitle={[
            x.from > p.today && c.from.replace('{d}', formatYmd(x.from)),
            x.to && c.until.replace('{d}', formatYmd(x.to)),
          ]
            .filter(Boolean)
            .join(' · ')}
          after={x.to === null ? <span className="text-danger">{c.remove}</span> : undefined}
          onClick={x.to === null ? () => setEnding(x) : undefined}
        />
      ))}
      <ConfirmSheet
        open={ending !== null}
        title={c.endAssistant}
        action={c.endAssistant}
        danger
        onClose={() => setEnding(null)}
        onConfirm={() => ending && p.onEndAssistant(ending.id)}
      >
        {c.endAssistantAsk.replace('{name}', ending?.fullName ?? '')}
      </ConfirmSheet>
    </Section>
  );
}

function hintOf(x: GroupTeacherViewProps['teachers'][number], mainId: string | null) {
  if (x.id === mainId) return c.currentTeacher;
  return x.groups > 0 ? c.groupsCount.replace('{n}', String(x.groups)) : undefined;
}

/** «Guruh ustozi»: asosiy (almashtirish) yoki yordamchi, qaysi kundan. */
export function GroupTeacherView(p: GroupTeacherViewProps) {
  const [role, setRole] = useState<Role>('main');
  const [from, setFrom] = useState(p.from);
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const picked = p.teachers.find((x) => x.id === teacherId);
  const same = role === 'main' && teacherId === p.mainTeacherId;
  const action = role === 'assistant' ? c.addAssistant : c.moveTo;
  useMainButton({
    text: picked && !same ? action.replace('{name}', picked.name) : c.save,
    disabled: !picked || same || from < p.from,
    loading: p.saving,
    onClick: () => teacherId && p.onSave({ teacherId, role, from }),
  });
  return (
    <Screen title={c.teacherTitle} subtitle={p.groupName} narrow>
      <Segmented<Role>
        label={c.role}
        value={role}
        options={[
          { value: 'main', label: c.mainTab },
          { value: 'assistant', label: c.assistant },
        ]}
        onChange={setRole}
      />
      <RadioRows
        label={c.role}
        value={teacherId}
        options={p.teachers.map((x) => ({
          value: x.id,
          title: x.name,
          hint: hintOf(x, p.mainTeacherId),
          before: <Avatar name={x.name} colorKey={x.id} />,
        }))}
        onChange={setTeacherId}
      />
      <Section footer={role === 'main' ? c.mainHint : undefined}>
        <StartDateRow
          label={c.sinceWhen}
          value={from}
          today={p.today}
          min={p.from}
          onPick={(v) => v && setFrom(v)}
        />
      </Section>
      {role === 'assistant' && <Assistants {...p} />}
    </Screen>
  );
}
