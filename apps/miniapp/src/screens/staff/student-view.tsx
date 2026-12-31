import type { StaffViewKind, StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  EmptyState,
  ListItem,
  LoadingState,
  SearchField,
  Section,
  Segmented,
} from '@lg/ui-tg';
import { Screen } from './form-kit.js';

interface Props {
  q: string;
  onQuery: (q: string) => void;
  kind: StaffViewKind;
  onKind: (kind: StaffViewKind) => void;
  rows: readonly StudentListRow[] | undefined;
  onPick: (row: StudentListRow) => void;
}

const SCREEN_NAME: Record<StaffViewKind, string> = {
  student: t.staffView.studentScreen,
  guardian: t.staffView.guardianScreen,
};

/** Xodim → o'quvchi/ota-ona paneli: kimning ekrani va qaysi o'quvchi (faqat o'z scope'idagilar). */
export function StudentViewPicker({ q, onQuery, kind, onKind, rows, onPick }: Props) {
  return (
    <Screen title={t.staffView.title} subtitle={t.staffView.hint} narrow>
      <Segmented<StaffViewKind>
        label={t.staffView.tabs}
        value={kind}
        options={[
          { value: 'student', label: t.staffView.student },
          { value: 'guardian', label: t.staffView.guardian },
        ]}
        onChange={onKind}
      />
      <SearchField
        value={q}
        placeholder={t.staffView.search}
        clearLabel={t.attendance.cancel}
        onChange={onQuery}
      />
      {!rows ? (
        <LoadingState rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState title={t.staffView.empty} hint={t.staffView.searchHint} />
      ) : (
        <Section>
          {rows.map((s) => (
            <ListItem
              key={s.id}
              before={<Avatar name={s.fullName} />}
              title={s.fullName}
              subtitle={[...s.groups.map((g) => g.name), SCREEN_NAME[kind]].join(' · ')}
              chevron
              onClick={() => onPick(s)}
            />
          ))}
        </Section>
      )}
    </Screen>
  );
}
