import { miniappMessages as t } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import type { QueryClient } from '@tanstack/react-query';

/** Ruxsat yoʻq / topilmadi — haqiqiy javob, ekran buni koʻrsatishi kerak. */
const temporary = (e: unknown) => !(e instanceof ApiError) || e.status >= 500 || e.status === 429;

/**
 * Ochiq sahifaning maʼlumotini (faol soʻrovlar) serverdan qayta oladi. Yangilab boʻlmasa —
 * ekrandagi eski maʼlumot qoladi (xato sahifasiga almashmaydi), qisqa xabar qaytadi.
 */
export async function refreshPage(client: QueryClient): Promise<string | null> {
  if (!navigator.onLine) return t.states.refreshOffline;
  const before = client
    .getQueryCache()
    .findAll({ type: 'active' })
    .map((query) => ({ query, state: query.state }));
  await client.refetchQueries({ type: 'active' });
  const lost = before.filter(
    ({ query, state }) =>
      state.status === 'success' && query.state.status === 'error' && temporary(query.state.error),
  );
  for (const { query, state } of lost) query.setState({ ...state, fetchStatus: 'idle' });
  if (before.some(({ query }) => query.state.fetchStatus === 'paused'))
    return t.states.refreshOffline;
  return lost.length > 0 ? t.states.refreshFailed : null;
}
