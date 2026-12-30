import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useFamilySchedule } from '../data/family-schedule.js';
import { QueryView } from '../data/query-view.js';
import { addDays } from '../data/time.js';
import { FamilyScheduleView } from '../screens/common/family-lessons.js';

/** M-STU-02 / MG-10: bitta oʻquvchining dars jadvali, hafta almashtirib koʻriladi. */
export function FamilySchedule({ studentId, name }: { studentId: string; name?: string }) {
  const today = useClock().today();
  const [selected, setSelected] = useState(today);
  const query = useFamilySchedule(studentId, selected);
  return (
    <QueryView query={query}>
      {({ days, lessons }) => (
        <FamilyScheduleView
          subtitle={name}
          today={today}
          days={days}
          selected={selected}
          lessons={lessons}
          onSelect={setSelected}
          onWeek={(step) => setSelected(addDays(selected, step * 7))}
          onToday={() => setSelected(today)}
        />
      )}
    </QueryView>
  );
}
