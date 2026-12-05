import type { EnrollmentDto, GroupDetail, StudentBillingSetupState } from '@lg/contracts';
import { formatPeriod, webMessages as t } from '@lg/i18n';
import { monthsBefore, type SetupGroup, type SetupRow, setupRequest } from '@lg/ui-core';
import { Button, Drawer, ErrorState, Field, LoadingState, MoneyField } from '@lg/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/client.js';
import { errorView } from '../../api/errors.js';
import { FormError } from '../../components/panel-section.js';

const c = t.studentCard.setup;

export const useSetupState = (studentId: string, enabled: boolean) =>
  useQuery({
    queryKey: ['billing', 'setup', studentId],
    queryFn: () => api.request<StudentBillingSetupState>(`/billing/students/${studentId}/setup`),
    enabled,
  });

const useGroupsOf = (enrollments: readonly EnrollmentDto[]) =>
  useQuery({
    queryKey: ['groups', 'prices', ...enrollments.map((e) => e.group.id)],
    queryFn: async (): Promise<SetupGroup[]> =>
      Promise.all(
        enrollments.map(async (e) => ({
          enrollmentId: e.id,
          groupId: e.group.id,
          name: e.group.name,
          price: BigInt((await api.request<GroupDetail>(`/groups/${e.group.id}`)).monthlyPrice),
        })),
      ),
  });

function MonthsField(p: {
  g: SetupGroup;
  row: SetupRow;
  today: string;
  onRow: (r: SetupRow) => void;
}) {
  const months = p.row.startDate ? monthsBefore(p.row.startDate, p.today) : [];
  if (months.length === 0) return <p className="text-sm text-text-muted">{c.noMonths}</p>;
  const set = (period: string, v: bigint | null | undefined) => {
    const rest = Object.entries(p.row.unpaid).filter(([k]) => k !== period);
    p.onRow({
      ...p.row,
      unpaid: Object.fromEntries(v === undefined ? rest : [...rest, [period, v]]),
    });
  };
  return (
    <ul className="flex flex-col gap-2">
      {months.map((m) => {
        const unpaid = m in p.row.unpaid;
        return (
          <li key={m} className="flex flex-col gap-2 rounded-md border border-border p-3">
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={unpaid}
                onChange={(e) => set(m, e.target.checked ? p.g.price : undefined)}
              />
              {formatPeriod(m)} — {c.unpaid}
            </label>
            {unpaid && (
              <MoneyField
                label={c.amount.replace('{month}', formatPeriod(m))}
                value={p.row.unpaid[m] ?? null}
                onChange={(v) => set(m, v)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function SetupGroups(p: {
  groups: readonly SetupGroup[];
  rows: Readonly<Record<string, SetupRow>>;
  today: string;
  onRow: (enrollmentId: string, r: SetupRow) => void;
  error: unknown;
}) {
  return (
    <div className="flex flex-col gap-6">
      {p.groups.map((g) => {
        const row = p.rows[g.enrollmentId];
        if (!row) return null;
        const onRow = (r: SetupRow) => p.onRow(g.enrollmentId, r);
        return (
          <section key={g.enrollmentId} className="flex flex-col gap-3">
            <h3 className="font-semibold text-text">{g.name}</h3>
            <Field
              label={c.startDate}
              type="date"
              max={p.today}
              value={row.startDate}
              error={row.startDate > p.today ? c.badDate : undefined}
              onChange={(e) => onRow({ ...row, startDate: e.target.value })}
            />
            <MonthsField g={g} row={row} today={p.today} onRow={onRow} />
            <p className="text-xs text-text-muted">{c.current}</p>
          </section>
        );
      })}
      <FormError error={p.error} />
    </div>
  );
}

/** W-06 Boshlang'ich holat (T-145): har faol guruh — kelgan sana va oldingi to'lanmagan oylar. */
export function SetupDrawer(p: {
  studentId: string;
  enrollments: readonly EnrollmentDto[];
  today: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const groups = useGroupsOf(p.enrollments);
  const [rows, setRows] = useState<Record<string, SetupRow>>(() =>
    Object.fromEntries(p.enrollments.map((e) => [e.id, { startDate: e.startDate, unpaid: {} }])),
  );
  const save = useMutation({
    mutationFn: (gs: readonly SetupGroup[]) =>
      api.request(`/billing/students/${p.studentId}/setup`, {
        method: 'POST',
        body: setupRequest(gs, rows, p.today),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['billing'] });
      void qc.invalidateQueries({ queryKey: ['students'] });
      p.onClose();
    },
  });
  const valid = Object.values(rows).every((r) => r.startDate !== '' && r.startDate <= p.today);
  const footer = (
    <>
      <Button variant="secondary" onClick={p.onClose}>
        {t.common.cancel}
      </Button>
      <Button
        disabled={!valid || !groups.data}
        loading={save.isPending}
        onClick={() => groups.data && save.mutate(groups.data)}
      >
        {t.common.save}
      </Button>
    </>
  );
  return (
    <Drawer open title={c.title} closeLabel={t.common.close} onClose={p.onClose} footer={footer}>
      <p className="mb-4 text-sm text-text-muted">{c.hint}</p>
      {groups.isPending ? (
        <LoadingState rows={3} />
      ) : groups.isError ? (
        <ErrorState {...errorView(groups.error, () => void groups.refetch())} />
      ) : (
        <SetupGroups
          groups={groups.data}
          rows={rows}
          today={p.today}
          onRow={(id, r) => setRows((prev) => ({ ...prev, [id]: r }))}
          error={save.error}
        />
      )}
    </Drawer>
  );
}
