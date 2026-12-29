import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { type Split, useRevenueSplit } from '../data/revenue-split.js';
import { RevenueSplitCard } from '../screens/staff/revenue-split.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

function Card() {
  const navigate = useNavigate();
  const [split, setSplit] = useState<Split>('group');
  const query = useRevenueSplit(split);
  return (
    <>
      <RevenueSplitCard
        split={split}
        rows={query.data}
        loading={query.isPending}
        onSplit={setSplit}
        onMore={() => void navigate({ to: '/staff/reports/$type', params: { type: 'revenue' } })}
      />
      <ErrorNotice error={query.error} />
    </>
  );
}

/** T-521: tushum kesimi — faqat `finance.view` (FR-FIN-3). */
export function HomeRevenue() {
  return useMe().permissions.includes('finance.view') ? <Card /> : null;
}
