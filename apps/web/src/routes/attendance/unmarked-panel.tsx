import type { UnmarkedLessonsResponse } from '@lg/contracts';
import { formatDate, webMessages as t } from '@lg/i18n';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { api } from '../../api/client.js';

const c = t.attendanceGrid;
const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:00`);

/**
 * W-12 belgilanmagan darslar (FR-ATT-5, T-112): boshlangan, lekin davomati yo'q darslar;
 * bosilsa — o'sha guruh jadvali. Bo'sh bo'lsa ko'rinmaydi.
 */
export function UnmarkedPanel({ onGroup }: { onGroup: (groupId: string) => void }) {
  const q = useQuery({
    queryKey: ['attendance', 'unmarked'],
    queryFn: () => api.request<UnmarkedLessonsResponse>('/attendance/unmarked'),
  });
  const items = q.data?.items ?? [];
  if (items.length === 0) return null;
  return (
    <section className="mb-4 rounded-md border border-warning/40 bg-warning-bg p-3">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-warning">
        <AlertTriangle className="size-4" aria-hidden />
        {c.unmarkedTitle.replace('{n}', String(items.length))}
      </h2>
      <ul className="flex flex-col gap-1">
        {items.map((l) => (
          <li key={l.lessonId}>
            <button
              type="button"
              className="flex w-full flex-wrap items-baseline justify-between gap-x-3 rounded px-2 py-1 text-left text-sm hover:bg-bg"
              onClick={() => onGroup(l.groupId)}
            >
              <span className="font-medium text-text">{l.groupName}</span>
              <span className="text-text-muted">
                {c.unmarkedItem
                  .replace('{date}', formatDate(at(l.date, l.startTime), { withYear: false }))
                  .replace('{time}', l.startTime.slice(0, 5))
                  .replace('{teacher}', l.teacherName)}{' '}
                · {c.unmarkedAgo.replace('{n}', String(Math.round(l.minutesPassed)))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
