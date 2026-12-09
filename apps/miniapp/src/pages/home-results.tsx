import { useNavigate } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import { spanRange, useOverview } from '../data/results.js';
import { ResultsHomeCard } from '../screens/results/home-card.js';
import { useMe } from '../session/session.js';

function Card() {
  const navigate = useNavigate();
  const query = useOverview('group', spanRange(useClock().today().slice(0, 7), 1));
  return (
    <ResultsHomeCard
      total={query.data?.total}
      failed={query.isError}
      onOpen={() => void navigate({ to: '/results/overview' })}
      onAttention={() => void navigate({ to: '/results/attention' })}
    />
  );
}

/** T-227: bosh sahifa bloki — Director/Admin markaz bo'yicha, Ustoz o'z guruhlari (server scope). */
export function HomeResults() {
  return useMe().permissions.includes('group.view') ? <Card /> : null;
}
