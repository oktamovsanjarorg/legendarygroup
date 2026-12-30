import type { DebtorItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useHaptic, useWide } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useNarrowList } from '../desk/pane.js';
import { QueryView } from '../data/query-view.js';
import {
  ALL_DEBTORS,
  type DebtorFilter,
  useDebtors,
  useRemindDebtor,
  useRemindPreview,
} from '../data/staff-debtors.js';
import { useReportFile } from '../data/staff-reports.js';
import type { PayTarget } from '../data/use-pay-form.js';
import { SendFile } from '../screens/results/kit.js';
import { DebtorsView } from '../screens/staff/debtors.js';
import { DEBT_FIRST } from '../screens/staff/debtors-table.js';
import { useMe } from '../session/session.js';
import { useFileActions } from './file-actions.js';
import { ErrorNotice, OkNotice } from './notice.js';
import { PaySheet } from './pay-sheet.js';
import { RemindSheet } from './remind-sheet.js';

/** «Qarzdorlik» hisoboti fayli — hisobot shu sahifaga qoʻshildi (T-602). */
function DebtFile() {
  const file = useFileActions(useReportFile('debt-aging', {}));
  return (
    <div className="px-3.5 pb-6">
      {file.notice}
      <SendFile {...file.props} />
    </div>
  );
}

/** MS-08 Qarzdorlar (T-132, FR-PAY-7, T-561): ruxsat — server (403 → «Ruxsat yo'q»). */
export function StaffDebtorsPage() {
  const me = useMe();
  const navigate = useNavigate();
  const haptic = useHaptic();
  const wide = useWide();
  const { id: openId } = useParams({ strict: false });
  const table = !useNarrowList() && wide;
  // Kompyuter jadvalida eng katta qarz birinchi; telefonda — server tartibi (oʻzgarmagan).
  const [filter, setFilter] = useState<DebtorFilter>(() =>
    wide ? { ...ALL_DEBTORS, sort: DEBT_FIRST } : ALL_DEBTORS,
  );
  const [target, setTarget] = useState<PayTarget | null>(null);
  const [reminding, setReminding] = useState(false);
  const query = useDebtors(filter);
  const preview = useRemindPreview(filter, query.isSuccess);
  const remind = useRemindDebtor();
  const onRemind = (d: DebtorItem) =>
    remind.mutate(d, { onSuccess: () => haptic.success(), onError: () => haptic.error() });
  return (
    <>
      <ErrorNotice error={remind.error ?? preview.error} />
      <OkNotice
        text={
          remind.isSuccess ? t.debtors.remindSent.replace('{name}', remind.variables.name) : null
        }
      />
      <QueryView query={query}>
        {(d) => (
          <DebtorsView
            data={d}
            filter={filter}
            canPay={me.permissions.includes('payment.create')}
            remind={
              preview.data
                ? { count: preview.data.items.length, already: preview.data.remindedToday }
                : null
            }
            desk={wide ? { openId } : undefined}
            table={table}
            onFilter={setFilter}
            onCard={(s) => void navigate({ to: '/staff/student/$id', params: { id: s.id } })}
            onPay={(s) => setTarget({ id: s.id, name: s.name })}
            onRemind={onRemind}
            onRemindAll={() => setReminding(true)}
            onMore={query.hasNextPage ? () => void query.fetchNextPage() : undefined}
          />
        )}
      </QueryView>
      {me.permissions.includes('finance.view') && query.isSuccess && <DebtFile />}
      <PaySheet target={target} onClose={() => setTarget(null)} />
      {reminding && <RemindSheet filter={filter} onClose={() => setReminding(false)} />}
    </>
  );
}
