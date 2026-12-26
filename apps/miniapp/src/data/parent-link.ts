import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useMe } from '../session/session.js';
import { useCurrentStudent } from './student-panel.js';

/** BR-52: oʻquvchi kirgan, lekin birorta ota-onasi botga ulanmagan (server natijani bermaydi). */
export function useParentMissing(): boolean {
  const own = useMe().activeRole === 'student';
  return useCurrentStudent(own).data?.guardianTelegram === false && own;
}

/** Ota-ona ulangan zahoti yopiq kelgan natijalar (ballsiz testlar, 403) qayta soʻraladi. */
export function useUnlockResults(missing: boolean): void {
  const qc = useQueryClient();
  const was = useRef(missing);
  useEffect(() => {
    if (was.current && !missing) {
      void qc.invalidateQueries({ queryKey: ['online-tests'] });
      void qc.invalidateQueries({ queryKey: ['student', 'results'] });
    }
    was.current = missing;
  }, [missing, qc]);
}
