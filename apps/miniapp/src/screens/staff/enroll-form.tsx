import { miniappMessages as t } from '@lg/i18n';
import { useMainButton } from '@lg/ui-tg';
import type { FirstMonth } from '../../data/first-month.js';
import type { TitulCode } from '../../data/titul-code.js';
import { Screen } from './form-kit.js';
import { GroupDetails, GroupPicker, type NewStudentViewProps } from './new-student.js';

const c = t.staffEnroll;

export interface EnrollForm {
  /** Bo'sh — tanlanmagan. */
  groupId: string;
  startDate: string;
}

/** Guruhga yozish (FR-STU-3) — yana bitta guruh yoki qaytgan o'quvchi; titul kodi tayyor (T-554). */
export function EnrollView(p: {
  student: string;
  groups: NewStudentViewProps['groups'];
  today: string;
  saving: boolean;
  form: EnrollForm;
  onForm: (f: EnrollForm) => void;
  firstMonth?: FirstMonth;
  titul?: { view: TitulCode | null; blocked: boolean };
  onSave: () => void;
}) {
  const { groupId, startDate } = p.form;
  useMainButton({
    text: c.save,
    disabled: groupId === '' || startDate === '' || p.titul?.blocked === true,
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={c.title} subtitle={p.student}>
      <GroupPicker
        groups={p.groups}
        empty={c.noGroups}
        value={groupId}
        onPick={(id) => p.onForm({ ...p.form, groupId: id })}
      />
      {groupId !== '' && (
        <GroupDetails
          today={p.today}
          startDate={startDate}
          onDate={(date) => p.onForm({ ...p.form, startDate: date })}
          dateLabel={c.startDate}
          hint={c.startHint}
          titul={p.titul?.view}
          firstMonth={p.firstMonth}
        />
      )}
    </Screen>
  );
}
