import type { StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, LoadingState, SearchField, Section } from '@lg/ui-tg';

interface Props {
  q: string;
  onQuery: (q: string) => void;
  rows: readonly StudentListRow[] | undefined;
  onPick: (row: StudentListRow) => void;
}

/** Xodim → o'quvchi/ota-ona paneli: o'quvchini tanlash (faqat o'z scope'idagilar). */
export function StudentViewPicker({ q, onQuery, rows, onPick }: Props) {
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-3">
      <h1 className="px-1 text-2xl font-bold text-text">{t.staffView.title}</h1>
      <p className="px-1 text-sm text-text-muted">{t.staffView.hint}</p>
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
              title={s.fullName}
              subtitle={[`#${s.code}`, ...s.groups.map((g) => g.name)].join(' · ')}
              chevron
              onClick={() => onPick(s)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}
