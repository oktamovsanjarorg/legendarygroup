import type { DebtWriteOffResult } from '@lg/contracts';
import { ApiError } from '@lg/ui-core';
import { ForbiddenState } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useDebtReset, useDebtResetPreview } from '../data/staff-debt-reset.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { QueryView } from '../data/query-view.js';
import { DebtResetView } from '../screens/staff/debt-reset.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

/**
 * MS-36 Hisobni noldan boshlash (T-194, BR-38). Standart — o'tgan oy (joriy oy hisobi qoladi);
 * Director joriy oyni ham tanlay oladi. Server javob bersa kalit yangilanadi (aloqa uzilsa — yo'q).
 */
export function StaffDebtResetPage() {
  const navigate = useNavigate();
  const allowed = useMe().permissions.includes('debt.write_off');
  const current = useClock().today().slice(0, 7);
  const [period, setPeriod] = useState(() => shiftPeriod(current, -1));
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [done, setDone] = useState<DebtWriteOffResult | null>(null);
  const preview = useDebtResetPreview(period);
  const reset = useDebtReset(key);
  if (!allowed) return <ForbiddenState onHome={() => void navigate({ to: '/' })} />;
  return (
    <QueryView query={preview}>
      {(data) => (
        <>
          <ErrorNotice error={reset.error} />
          <DebtResetView
            key={period}
            period={period}
            current={current}
            onStep={(step) => {
              setDone(null);
              setPeriod((x) => shiftPeriod(x, step));
            }}
            preview={data}
            busy={reset.isPending}
            done={done}
            onSubmit={(reason) =>
              reset.mutate(
                { throughPeriod: period, reason, expectedTotal: data.total },
                {
                  onSuccess: (r) => {
                    setDone(r);
                    setKey(crypto.randomUUID());
                  },
                  onError: (e) => {
                    if (e instanceof ApiError) setKey(crypto.randomUUID());
                  },
                },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}
