import { formatDate, miniappMessages as t } from '@lg/i18n';
import { atTashkent } from './time.js';

const l = t.lesson;
const day = (ymd: string) => formatDate(atTashkent(ymd, '12:00'), { withYear: false });

interface Window {
  date: string;
  canEdit: boolean;
  /** Ustoz shu kun oxirigacha tuzata oladi; xodimda — `null`. */
  editUntil: string | null;
}

/** BR-30: yopiq davomat — guruh nomi va dars kuni tagidagi bitta qator. */
export function lockedText(w: Window, today: string): string | undefined {
  if (w.canEdit) return undefined;
  return w.date > today ? l.attendanceFuture : l.attendanceClosed;
}

/** BR-30: oʻtgan, lekin ustozga hali ochiq dars — qachongacha tuzatsa boʻladi. */
export function editNote(w: Window, today: string): string | undefined {
  if (!w.canEdit || w.date >= today || !w.editUntil) return undefined;
  return w.editUntil === today ? l.editLastDay : l.editPast.replace('{until}', day(w.editUntil));
}
