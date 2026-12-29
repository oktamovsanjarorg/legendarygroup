import { ApiError, errorText } from '@lg/ui-core';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@lg/ui-tg';
import type { UseQueryResult } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';

interface Props<T> {
  query: UseQueryResult<T>;
  /** Bo'sh holat: shart va matn (bo'lmasa — ma'lumot har doim ko'rsatiladi). */
  empty?: { when: (data: T) => boolean; title: string; hint?: string; action?: ReactNode };
  rows?: number;
  children: (data: T) => ReactNode;
}

/**
 * Har ekranning 5 holati (CLAUDE.md, 11-ux §4): yuklanmoqda, bo'sh, xato (qayta urinish +
 * requestId), ruxsat yo'q (403). Offline — `AppLayout` chizig'i; keshdagi ma'lumot ko'rsatiladi.
 */
export function QueryView<T>({ query, empty, rows, children }: Props<T>) {
  const navigate = useNavigate();
  if (query.isPending) return <LoadingState rows={rows} />;
  const e = query.error;
  // Aloqa uzilib yangilanmay qolsa, ochiq turgan maʼlumot (va yozilayotgan forma) yoʻqolmaydi.
  const stale = query.data !== undefined && !(e instanceof ApiError);
  if (query.isError && !stale) {
    if (e instanceof ApiError && e.status === 403)
      return <ForbiddenState onHome={() => void navigate({ to: '/' })} />;
    return (
      <ErrorState
        message={errorText(e)}
        requestId={e instanceof ApiError ? e.requestId : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const { data } = query as { data: T };
  if (empty?.when(data))
    return <EmptyState title={empty.title} hint={empty.hint} action={empty.action} />;
  return <>{children(data)}</>;
}
