import { Navigate, useParams } from '@tanstack/react-router';
import { useLessonAttendance } from '../data/attendance.js';
import { QueryView } from '../data/query-view.js';

/** Eski «tezkor test» manzili: dars guruhi va kuni bilan «Yangi test → Qogʻozda» ochiladi. */
export function QuickTestRedirect() {
  const { id } = useParams({ from: '/lesson/$id/quick-test' });
  return (
    <QueryView query={useLessonAttendance(id)} rows={4}>
      {(a) => (
        <Navigate
          to="/tests/new"
          search={{ mode: 'paper', group: a.groupId, date: a.date }}
          replace
        />
      )}
    </QueryView>
  );
}
