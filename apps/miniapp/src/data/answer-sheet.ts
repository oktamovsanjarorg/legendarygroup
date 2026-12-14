import type { AttemptView, SaveAttemptResponse } from '@lg/contracts';
import { ApiError } from '@lg/ui-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Answers } from './attempt-map.js';
import { attemptPath } from './online-tests.js';
import { useApi } from './deps.js';

export type SaveStatus = 'saved' | 'saving' | 'offline' | 'error';

interface Stored {
  seq: number;
  pending: Answers;
}

const SAVE_DELAY_MS = 700;
const RETRY_MS = 5000;
const storeKey = (attemptId: string) => `lg.attempt.${attemptId}`;

/** Yuborilmagan javoblar qurilmada (offline navbat): ilova yopilsa ham yo'qolmaydi. */
function readStored(attemptId: string): Stored | null {
  try {
    const raw = localStorage.getItem(storeKey(attemptId));
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

function writeStored(attemptId: string, s: Stored | null): void {
  try {
    if (s && Object.keys(s.pending).length)
      localStorage.setItem(storeKey(attemptId), JSON.stringify(s));
    else localStorage.removeItem(storeKey(attemptId));
  } catch {
    /* xotirada qoladi */
  }
}

const isClosed = (e: unknown) => e instanceof ApiError && e.code === 'ATTEMPT_CLOSED';
const isNetwork = (e: unknown) => !(e instanceof ApiError);

/**
 * M-STU-07 avtosaqlash (BR-45): har o'zgarish qurilmaga yoziladi va qisqa pauzadan so'ng serverga
 * `clientSeq` bilan ketadi (takror yuborish xavfsiz). Internet yo'q — navbatda turadi va qayta uriniladi.
 * Server «yopilgan» desa (vaqt tugadi) — `onClosed`.
 */
export function useAnswerSheet(attempt: AttemptView, onClosed: () => void) {
  const stored = useRef<Stored>(
    (() => {
      const s = readStored(attempt.id);
      return { seq: Math.max(attempt.clientSeq, s?.seq ?? 0), pending: s?.pending ?? {} };
    })(),
  );
  const [answers, setAnswers] = useState<Answers>(() => ({
    ...attempt.answers,
    ...stored.current.pending,
  }));
  const [status, setStatus] = useState<SaveStatus>(
    Object.keys(stored.current.pending).length ? 'offline' : 'saved',
  );
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = useFlush({ attempt, stored, timer, setStatus, onClosed });

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      void flush();
    }, SAVE_DELAY_MS);
  }, [flush]);

  const set = useCallback(
    (patch: Answers) => {
      setAnswers((prev) => ({ ...prev, ...patch }));
      Object.assign(stored.current.pending, patch);
      writeStored(attempt.id, stored.current);
      schedule();
    },
    [attempt.id, schedule],
  );

  useOnlineRetry(flush);
  useEffect(() => {
    if (Object.keys(stored.current.pending).length) void flush();
    return () => clearTimeout(timer.current);
  }, [flush]);

  /** Topshirish: yuborilmagan javoblar shu so'rovda ketadi. */
  const submitBody = useCallback(() => {
    clearTimeout(timer.current);
    const s = stored.current;
    s.seq += 1;
    return { clientSeq: s.seq, answers: { ...s.pending } };
  }, []);
  const forget = useCallback(() => writeStored(attempt.id, null), [attempt.id]);

  return { answers, status, set, submitBody, forget };
}

interface FlushDeps {
  attempt: AttemptView;
  stored: { current: Stored };
  timer: { current: ReturnType<typeof setTimeout> | undefined };
  setStatus: (s: SaveStatus) => void;
  onClosed: () => void;
}

/** Navbatdagi javoblarni bitta so'rovda yuboradi; xatoda — qayta urinish rejalashtiriladi. */
function useFlush({ attempt, stored, timer, setStatus, onClosed }: FlushDeps) {
  const api = useApi();
  const inFlight = useRef(false);
  const closedRef = useRef(onClosed);
  closedRef.current = onClosed;
  const later = (ms: number) => {
    timer.current = setTimeout(() => {
      timer.current = undefined;
      void flushRef.current();
    }, ms);
  };
  const flushRef = useRef<() => Promise<void>>(async () => undefined);
  const flush = useCallback(async (): Promise<void> => {
    const s = stored.current;
    if (inFlight.current || !Object.keys(s.pending).length) return;
    inFlight.current = true;
    const sent = { ...s.pending };
    s.seq += 1;
    setStatus('saving');
    try {
      await api.request<SaveAttemptResponse>(`${attemptPath(attempt.testId)}/answers`, {
        method: 'PUT',
        body: { clientSeq: s.seq, answers: sent },
      });
      // Yuborilgandan keyin o'zgarganlari navbatda qoladi
      s.pending = Object.fromEntries(Object.entries(s.pending).filter(([q, v]) => sent[q] !== v));
      writeStored(attempt.id, s);
      setStatus(Object.keys(s.pending).length ? 'saving' : 'saved');
    } catch (e) {
      writeStored(attempt.id, s);
      if (isClosed(e)) return closedRef.current();
      setStatus(isNetwork(e) ? 'offline' : 'error');
      later(RETRY_MS);
    } finally {
      inFlight.current = false;
    }
    if (Object.keys(s.pending).length && !timer.current) later(SAVE_DELAY_MS);
  }, [api, attempt.id, attempt.testId, stored, timer, setStatus]);
  flushRef.current = flush;
  return flush;
}

function useOnlineRetry(flush: () => Promise<void>) {
  useEffect(() => {
    const on = () => void flush();
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [flush]);
}
