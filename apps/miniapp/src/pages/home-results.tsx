import { useNavigate } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import { resetResultsPeriod } from '../data/results-period.js';
import { spanRange, useOverview } from '../data/results.js';
import { ResultsHomeCard } from '../screens/results/home-card.js';
import { useMe } from '../session/session.js';

function Card() {
  const navigate = useNavigate();
  const query = useOverview('group', spanRange(useClock().today().slice(0, 7), 1));
  const go = (to: '/results/overview' | '/results/attention') => {
    resetResultsPeriod();
    void navigate({ to });
  };
  return (
    <ResultsHomeCard
      total={query.data?.total}
      failed={query.isError}
      onOpen={() => go('/results/overview')}
      onAttention={() => go('/results/attention')}
    />
  );
}

/** T-227: bosh sahifa bloki — Director/Admin markaz bo'yicha, Ustoz o'z guruhlari (server scope). */
export function HomeResults() {
  return useMe().permissions.includes('group.view') ? <Card /> : null;
}
