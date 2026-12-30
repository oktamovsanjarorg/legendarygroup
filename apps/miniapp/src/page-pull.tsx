import { PullToRefresh, useBottomState } from '@lg/ui-tg';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { refreshPage } from './data/refresh-page.js';

/**
 * Pastga tortish ishlamaydigan sahifalar (T-589): yozishma va yordamchi, davomat/baho/ball
 * kiritish, yangi va tahrirlash shakllari — yozilgani yoʻqolmasin.
 */
const NO_PULL = [
  /^\/(chat|tickets)$/,
  /^\/staff\/(chat|assistant)(\/|$)/,
  /^\/lesson\//,
  /^\/staff\/lessons\/[^/]+\/attendance$/,
  /\/(new|edit|import|import-questions|quick-test|paper|key|announce)(\/|$)/,
  /^\/tests\/import\//,
  /\/comment\//,
];

export const pullAllowed = (path: string): boolean => !NO_PULL.some((r) => r.test(path));

export function PagePull({ path, children }: { path: string; children: ReactNode }) {
  const client = useQueryClient();
  const { unsaved } = useBottomState();
  return (
    <PullToRefresh
      page={path}
      enabled={pullAllowed(path) && !unsaved}
      onRefresh={() => refreshPage(client)}
    >
      {children}
    </PullToRefresh>
  );
}
