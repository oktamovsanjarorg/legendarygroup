import type { GroupLessonDay } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ActionSheet, DateBar, useHaptic } from '@lg/ui-tg';
import { type RefObject, useState } from 'react';
import { LessonCalendar } from './lesson-calendar.js';
import { dayTitle, neighbours, type OpenLesson, withOpen } from './lesson-days.js';

const d = t.lessonDays;

/** Ochiq kunning formasi: boshqa kunga oʻtishdan oldin soʻraladi. */
export interface LessonGuard {
  dirty: boolean;
  /** `false` — saqlanmadi (xatosi sahifada): shu kunda qolinadi. */
  save: () => Promise<boolean>;
}

export interface LessonDatesProps {
  lessons: readonly GroupLessonDay[];
  open: OpenLesson;
  today: string;
  /** Saqlanmoqda — kun almashmaydi. */
  busy?: boolean;
  onOpen: (lessonId: string) => void;
}

/** Sana qatori (T-566): ‹ › guruhning oldingi/keyingi darsiga, sana bosilsa — kalendar. */
export function LessonDates(p: LessonDatesProps & { guard?: RefObject<LessonGuard | null> }) {
  const h = useHaptic();
  const [calendar, setCalendar] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const lessons = withOpen(p.lessons, p.open);
  const { prev, next } = neighbours(lessons, p.open.id);
  const go = (id: string) => {
    setAsked(null);
    p.onOpen(id);
  };
  const pick = (l: GroupLessonDay) => {
    setCalendar(false);
    if (l.id === p.open.id) return;
    h.selection();
    if (p.guard?.current?.dirty) setAsked(l.id);
    else go(l.id);
  };
  const saveAndGo = async (id: string) => {
    setAsked(null);
    if (await p.guard?.current?.save()) go(id);
  };
  const step = (l: GroupLessonDay | undefined) => (l && !p.busy ? () => pick(l) : undefined);
  return (
    <>
      <DateBar
        {...dayTitle(lessons, p.open, p.today)}
        prevLabel={d.prev}
        nextLabel={d.next}
        openLabel={d.open}
        onPrev={step(prev)}
        onNext={step(next)}
        onOpen={p.busy ? undefined : () => setCalendar(true)}
      />
      {calendar && (
        <LessonCalendar
          lessons={lessons}
          open={p.open}
          onPick={pick}
          onClose={() => setCalendar(false)}
        />
      )}
      <ActionSheet
        open={asked !== null}
        title={d.leaveTitle}
        cancelLabel={d.stay}
        onClose={() => setAsked(null)}
        actions={[
          { label: d.saveAndGo, onSelect: () => asked && void saveAndGo(asked) },
          { label: d.drop, tone: 'danger', onSelect: () => asked && go(asked) },
        ]}
      />
    </>
  );
}
