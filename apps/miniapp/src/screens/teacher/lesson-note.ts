import { miniappMessages as t } from '@lg/i18n';
import type { TeacherLesson } from '../../data/teacher-day.js';

const h = t.teacherHome;

/** Guruh nomi tagida: «Belgilanmagan · 1-xona», «Yordamchi · 2-xona». */
export function lessonNote(l: TeacherLesson): string[] {
  const waiting = l.state === 'mark' || l.missed;
  const role = l.role === 'assistant' || l.role === 'substitute' ? h[l.role] : null;
  return [waiting ? h.unmarked : null, role, l.room].filter((x): x is string => Boolean(x));
}
