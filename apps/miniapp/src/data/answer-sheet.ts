import type { AttemptView, SaveAttemptResponse } from '@lg/contracts';
import { ApiError } from '@lg/ui-core';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Answers } from './attempt-map.js';
import { attemptKey, attemptPath } from './online-tests.js';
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
 * Server «yopilgan» desa (vaqt tugadi) — `onClosed(yetib bormagan javoblar soni)`.
 * Saqlangani urinish keshiga ham yoziladi: testdan chiqib qaytganda javoblar joyida turadi.
 */
export function useAnswerSheet(attempt: AttemptView, onClosed: (lost: number) => void) {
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
  onClosed: (lost: number) => void;
}

/** Navbatdagi javoblarni bitta so'rovda yuboradi; xatoda — qayta urinish rejalashtiriladi. */
function useFlush({ attempt, stored, timer, setStatus, onClosed }: FlushDeps) {
  const api = useApi();
  const remember = useRememberSaved(attempt.testId);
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
      const path = `${attemptPath(attempt.testId)}/answers`;
      const body = { clientSeq: s.seq, answers: sent };
      const r = await api.request<SaveAttemptResponse>(path, { method: 'PUT', body });
      if (r.saved) {
        remember(sent, s.seq);
        // Yuborilgandan keyin o'zgarganlari navbatda qoladi
        s.pending = Object.fromEntries(Object.entries(s.pending).filter(([q, v]) => sent[q] !== v));
      } else s.seq = r.clientSeq; // serverda yangiroq raqam — shu javoblar qayta ketadi
      writeStored(attempt.id, s);
      setStatus(Object.keys(s.pending).length ? 'saving' : 'saved');
    } catch (e) {
      if (isClosed(e)) {
        const lost = Object.keys(s.pending).length;
        s.pending = {};
        writeStored(attempt.id, s);
        return closedRef.current(lost);
      }
      writeStored(attempt.id, s);
      setStatus(isNetwork(e) ? 'offline' : 'error');
      later(RETRY_MS);
    } finally {
      inFlight.current = false;
    }
    if (Object.keys(s.pending).length && !timer.current) later(SAVE_DELAY_MS);
  }, [api, attempt.id, attempt.testId, stored, timer, setStatus, remember]);
  flushRef.current = flush;
  return flush;
}

/** Server qabul qilgan javoblar urinish keshiga: qayta ochilganda shu holatdan davom etadi. */
function useRememberSaved(testId: string) {
  const qc = useQueryClient();
  return useCallback(
    (sent: Answers, clientSeq: number) =>
      qc.setQueryData<AttemptView | null>(
        attemptKey(testId),
        (a) => a && { ...a, clientSeq, answers: { ...a.answers, ...sent } },
      ),
    [qc, testId],
  );
}

function useOnlineRetry(flush: () => Promise<void>) {
  useEffect(() => {
    const on = () => void flush();
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [flush]);
}
