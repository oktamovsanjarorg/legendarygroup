import { ApiError, errorText } from '@lg/ui-core';
import { ForbiddenState } from '@lg/ui-tg';
import type { UseQueryResult } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { miniappMessages } from '@lg/i18n';
import { Button, EmptyState, SkeletonRows } from './kit/index.js';
import './messages.css';
import './desk.css';

const c = miniappMessages.chat;

/** Maʼlumot kelguncha: yuklanmoqda (skelet) yoki xato va «Qayta urinish». */
export function ChatWaiting({
  error,
  title,
  onRetry,
  head,
}: {
  error: string | null;
  title: string;
  onRetry: () => void;
  head?: ReactNode;
}) {
  return (
    <section className="msg-fon msg-list" data-testid="chat-waiting">
      {head}
      <div className="msg-wait">
        {error ? (
          <EmptyState
            title={title}
            text={error}
            action={<Button onClick={onRetry}>{c.retry}</Button>}
          />
        ) : (
          <SkeletonRows count={4} label={c.loading} />
        )}
      </div>
    </section>
  );
}

/**
 * Suhbat ekranlarining holatlari. `QueryView` dan farqi: 8–10 soniyalik jim yangilash xato bersa
 * (internet uzildi) ochiq turgan yozishma yoʻqolmaydi.
 */
export function ChatQuery<T>({
  query,
  title,
  head,
  children,
}: {
  query: UseQueryResult<T>;
  title: string;
  head?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const navigate = useNavigate();
  const { data, error } = query;
  if (data !== undefined) return <>{children(data)}</>;
  if (error instanceof ApiError && error.status === 403)
    return <ForbiddenState onHome={() => void navigate({ to: '/' })} />;
  return (
    <ChatWaiting
      head={head}
      title={title}
      error={error ? errorText(error) : null}
      onRetry={() => void query.refetch()}
    />
  );
}
