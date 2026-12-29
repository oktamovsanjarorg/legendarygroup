import { miniappMessages as t } from '@lg/i18n';
import { NowCard } from '@lg/ui-tg';
import { type FamilyLesson, inDaysText } from '../../data/family-lessons.js';
import { dayLabel, dayName } from '../staff/calendar-week.js';

const f = t.familyLessons;

/** Boʻsh boʻlmagan boʻlaklar « · » bilan. */
export const dot = (...parts: (string | null | false | undefined)[]) =>
  parts.filter(Boolean).join(' · ');

/** Koʻk karta: ketayotgan dars yoki keyingisi (tugagani emas) — oʻquvchi va ota-onada bir xil. */
export function LessonCard(p: { l: FamilyLesson; today: string; onClick: () => void }) {
  const { l } = p;
  const now = l.phase === 'now';
  return (
    <NowCard
      label={now ? f.now : f.next}
      when={now ? `${l.start}–${l.end}` : inDaysText(l.date, p.today)}
      title={l.group}
      subtitle={
        now
          ? dot(l.teacher, l.room)
          : dot(`${dayName(l.date)}, ${dayLabel(l.date)}`, l.start, l.room)
      }
      onClick={p.onClick}
    />
  );
}
