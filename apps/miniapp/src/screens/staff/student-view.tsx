import type { StaffViewKind, StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  DataTable,
  type DeskColumn,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskSearch,
  EmptyState,
  ListItem,
  LoadingState,
  SearchField,
  Section,
  Segmented,
} from '@lg/ui-tg';
import { useDeskList } from '../../desk/pane.js';
import { Screen } from './form-kit.js';
import { Who } from './payments-unpaid.js';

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
export function StudentViewPicker(p: Props) {
  return useDeskList() ? <ViewDesk {...p} /> : <ViewList {...p} />;
}

const KINDS = [
  { value: 'student', label: t.staffView.student },
  { value: 'guardian', label: t.staffView.guardian },
] as const;

const columns: DeskColumn<StudentListRow>[] = [
  { key: 'name', head: t.deskTables.student, cell: (s) => <Who name={s.fullName} /> },
  {
    key: 'code',
    head: t.deskPages.lists.code,
    from: 'sm',
    cell: (s) => <span className="tabular-nums">{`#${s.code}`}</span>,
  },
  {
    key: 'group',
    head: t.deskTables.group,
    wrap: true,
    cell: (s) => s.groups.map((g) => g.name).join(', '),
  },
];

/** Kompyuterda: tanlov va qidiruv bir qatorda, jadval (server ism boʻyicha birinchi 20 tasini beradi). */
function ViewDesk({ q, onQuery, kind, onKind, rows, onPick }: Props) {
  return (
    <DeskPage>
      <DeskHeader title={t.staffView.title} sub={t.staffView.hint} />
      <DeskFilters>
        <Segmented<StaffViewKind>
          label={t.staffView.tabs}
          value={kind}
          options={KINDS}
          onChange={onKind}
        />
        <DeskSearch>
          <SearchField
            value={q}
            placeholder={t.staffView.search}
            clearLabel={t.attendance.cancel}
            onChange={onQuery}
          />
        </DeskSearch>
      </DeskFilters>
      {!rows ? (
        <LoadingState rows={4} />
      ) : (
        <DataTable
          label={t.staffView.title}
          columns={columns}
          rows={rows}
          rowKey={(s) => s.id}
          onOpen={onPick}
          empty={<EmptyState title={t.staffView.empty} hint={t.staffView.searchHint} />}
        />
      )}
    </DeskPage>
  );
}

function ViewList({ q, onQuery, kind, onKind, rows, onPick }: Props) {
  return (
    <Screen title={t.staffView.title} subtitle={t.staffView.hint} narrow>
      <Segmented<StaffViewKind>
        label={t.staffView.tabs}
        value={kind}
        options={KINDS}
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
