import { BottomSheet } from '@lg/ui-tg';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  auditItemKey,
  type AuditFilter,
  useAuditItem,
  useAuditLog,
  useStaffActivity,
  useSuspicious,
} from '../data/staff-audit.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { AuditRecord } from '../screens/staff/audit-sheet.js';
import {
  AuditLogList,
  AuditScreen,
  type AuditTab,
  StaffActivityList,
  SuspiciousList,
} from '../screens/staff/audit.js';
import { PeriodBar } from '../screens/staff/kit.js';
import { actionLabel } from '../data/audit-look.js';

function LogTab({ today, onOpen }: { today: string; onOpen: (id: string) => void }) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<AuditFilter>('all');
  const query = useAuditLog(filter);
  return (
    <QueryView query={query}>
      {(data) => (
        <AuditLogList
          items={data.pages.flat()}
          today={today}
          filter={filter}
          hasMore={query.hasNextPage}
          onFilter={setFilter}
          onMore={() => void query.fetchNextPage()}
          onOpen={(x) => {
            qc.setQueryData(auditItemKey(x.id), x);
            onOpen(x.id);
          }}
        />
      )}
    </QueryView>
  );
}

/** Ochilgan yozuv: roʻyxatdagisi keshdan, havoladagisi serverdan. */
function RecordSheet(p: { id: string; today: string; onClose: () => void }) {
  const navigate = useNavigate();
  const query = useAuditItem(p.id);
  return (
    <BottomSheet label={actionLabel(query.data?.action ?? '')} cards onClose={p.onClose}>
      <QueryView query={query}>
        {(item) => (
          <AuditRecord
            item={item}
            today={p.today}
            onStudent={(id) => void navigate({ to: '/staff/student/$id', params: { id } })}
          />
        )}
      </QueryView>
    </BottomSheet>
  );
}

function AuditPage({ openId, onClosed }: { openId?: string; onClosed?: () => void }) {
  const today = useClock().today();
  const current = today.slice(0, 7);
  const [tab, setTab] = useState<AuditTab>('log');
  const [open, setOpen] = useState(openId);
  const [period, setPeriod] = useState(current);
  const suspicious = useSuspicious();
  const staff = useStaffActivity(period);
  const close = () => {
    setOpen(undefined);
    onClosed?.();
  };
  return (
    <AuditScreen
      tab={tab}
      onTab={setTab}
      suspicious={suspicious.data?.length}
      action={
        tab === 'staff' && (
          <PeriodBar
            period={period}
            current={current}
            onStep={(s) => setPeriod(shiftPeriod(period, s))}
          />
        )
      }
    >
      {tab === 'log' && <LogTab today={today} onOpen={setOpen} />}
      {tab === 'suspicious' && (
        <QueryView query={suspicious}>
          {(items) => <SuspiciousList items={items} today={today} onOpen={setOpen} />}
        </QueryView>
      )}
      {tab === 'staff' && (
        <QueryView query={staff}>{(items) => <StaffActivityList items={items} />}</QueryView>
      )}
      {open && <RecordSheet id={open} today={today} onClose={close} />}
    </AuditScreen>
  );
}

/** MS-33 Audit (T-162). */
export const StaffAuditPage = () => <AuditPage />;

/** Havoladan: roʻyxat ustida oʻsha yozuv ochiq turadi. */
export function StaffAuditItemPage() {
  const { id } = useParams({ from: '/staff/audit/$id' });
  const navigate = useNavigate();
  return (
    <AuditPage
      key={id}
      openId={id}
      onClosed={() => void navigate({ to: '/staff/audit', replace: true })}
    />
  );
}
