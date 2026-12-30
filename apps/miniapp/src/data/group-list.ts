import type { GroupListItem, GroupSlot } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { shortPerson } from './attendance-day.js';
import { shortNames } from './student-pages.js';
import { groupMark } from './teacher-students.js';

const c = t.staffGroups;
type Slot = Pick<GroupSlot, 'weekday' | 'startTime'>;
const day = (weekday: number) => t.schedule.weekdays[weekday - 1] ?? '';

/** «Se Pa Sh 09:00»: tugash vaqtisiz; har xil vaqtdagi kunlar vergul bilan. */
export function scheduleShort(slots: readonly Slot[], sep = ' '): string {
  const byTime = new Map<string, number[]>();
  for (const s of slots) byTime.set(s.startTime, [...(byTime.get(s.startTime) ?? []), s.weekday]);
  return [...byTime]
    .map(([time, days]) => ({ time, days: [...new Set(days)].sort((a, b) => a - b) }))
    .sort((a, b) => (a.days[0] ?? 0) - (b.days[0] ?? 0) || a.time.localeCompare(b.time))
    .map((x) => `${x.days.map(day).join(' ')}${sep}${x.time}`)
    .join(', ');
}

export interface GroupRowData {
  group: GroupListItem;
  mark: string;
  line: string[];
  /** «11/16». */
  filled: string;
  /** Yigʻilayotgan guruhga hali ustoz yoki jadval kerak. */
  todo: boolean;
}

/** Yigʻilayotgan guruhda nima yetishmaydi; hammasi bor boʻlsa — `null`. */
function missing(g: GroupListItem): string | null {
  const [teacher, schedule] = [!g.mainTeacher, g.slots.length === 0];
  if (teacher && schedule) return c.missing.both;
  return teacher ? c.missing.teacher : schedule ? c.missing.schedule : null;
}

function rowLine(g: GroupListItem): string[] {
  return [
    g.status === 'paused' && c.statuses.paused,
    scheduleShort(g.slots) || c.noSchedule,
    g.mainTeacher ? shortPerson(g.mainTeacher.fullName) : c.noTeacher,
  ].filter((x): x is string => Boolean(x));
}

const byName = (a: GroupRowData, b: GroupRowData) =>
  a.group.name.localeCompare(b.group.name, 'uz', { numeric: true });

/**
 * «Guruhlar» qatorlari: nomi boʻyicha (9-A, keyin 10-B). Yigʻilayotgani — alohida boʻlimda.
 */
export function groupRows(
  items: readonly GroupListItem[],
  counts: Readonly<Record<string, number>>,
): { open: GroupRowData[]; forming: GroupRowData[] } {
  const shorts = shortNames(items.map((g) => g.name));
  const rows = items
    .map((g, i): GroupRowData => {
      const n = counts[g.id] ?? 0;
      const filled = c.filled.replace('{n}', String(n)).replace('{max}', String(g.maxStudents));
      const need = g.status === 'forming' ? missing(g) : null;
      return {
        group: g,
        mark: groupMark(shorts[i] ?? g.name),
        line: need ? [need, ...(n > 0 ? [filled] : [])] : rowLine(g),
        filled,
        todo: need !== null,
      };
    })
    .sort(byName);
  const forming = (r: GroupRowData) => r.group.status === 'forming';
  return { open: rows.filter((r) => !forming(r)), forming: rows.filter(forming) };
}
