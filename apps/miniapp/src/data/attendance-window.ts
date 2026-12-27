import { formatDate, miniappMessages as t } from '@lg/i18n';
import { addDays, atTashkent } from './time.js';

const l = t.lesson;
const day = (ymd: string) => formatDate(atTashkent(ymd, '12:00'), { withYear: false });

interface Window {
  date: string;
  canEdit: boolean;
  /** Ustoz shu kun oxirigacha tuzata oladi; xodimda — `null`. */
  editUntil: string | null;
}

/** BR-30: yopiq davomat — guruh nomi tagidagi bitta qator («20-dekabr darsi · davomat yopilgan»). */
export function lockedText(w: Window, today: string): string | undefined {
  if (w.canEdit) return undefined;
  return (w.date > today ? l.attendanceFuture : l.attendanceClosed).replace('{date}', day(w.date));
}

/** BR-30: oʻtgan, lekin ustozga hali ochiq dars — qachongacha tuzatsa boʻladi. */
export function editNote(w: Window, today: string): string | undefined {
  if (!w.canEdit || w.date >= today || !w.editUntil) return undefined;
  const text =
    w.editUntil === today
      ? l.editLastDay
      : w.date === addDays(today, -1)
        ? l.editYesterday
        : l.editPast;
  return text.replace('{date}', day(w.date)).replace('{until}', day(w.editUntil));
}
