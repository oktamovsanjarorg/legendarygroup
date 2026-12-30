import type { StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { familyLessons } from '../data/family-lessons.js';
import { homeWeek } from '../data/home-lessons.js';
import { QueryView } from '../data/query-view.js';
import { studentStats } from '../data/student-numbers.js';
import {
  useCurrentStudent,
  useMonthLessons,
  useStudentResults,
  useStudentToday,
} from '../data/student-panel.js';
import { StudentResultsView } from '../screens/student/results.js';
import { StudentNumbersSection, StudentTodayView } from '../screens/student/today.js';
import { FamilySchedule } from './family-schedule.js';
import { isParentRequired, ResultsLocked } from './results-locked.js';
import { StudentTodayTests, useTodayTests } from './student-today-tests.js';

/** `/students` boʻsh — Telegram oʻquvchiga bogʻlanmagan (uzilgan) holat. */
export const NOT_LINKED = {
  when: (s: unknown) => s === null,
  title: t.studentPanel.notLinked,
  hint: t.studentPanel.notLinkedHint,
};

/**
 * M-STU-01 Oʻquvchi bugungi darslar sahifasi.
 */
export function StudentTodayPage() {
  const studentQuery = useCurrentStudent();

  return (
    <QueryView query={studentQuery} empty={NOT_LINKED}>
      {(student) => student && <StudentTodayInner student={student} />}
    </QueryView>
  );
}

/** BR-52: ota-onasi botda boʻlmasa natija soʻralmaydi — tepadagi yozuv ulashga chaqiradi. */
const resultsOpen = (s: StudentListRow) => s.guardianTelegram !== false;

/** «Qanday oʻqiyapman» — sonlar kelmasa boʻlim chiqmaydi, darslar baribir koʻrinadi. */
function TodayNumbers({ studentId }: { studentId: string }) {
  const navigate = useNavigate();
  const today = useClock().today();
  const { data, isError } = useStudentResults(studentId);
  if (isError && !data) return null;
  return (
    <StudentNumbersSection
      stats={data && studentStats(data, today)}
      onMore={() => void navigate({ to: '/results' })}
    />
  );
}

function StudentTodayInner({ student }: { student: StudentListRow }) {
  const query = useStudentToday(student.id);
  const navigate = useNavigate();
  const clock = useClock();
  const today = clock.today();
  const [selected, setSelected] = useState(today);
  const tests = useTodayTests();

  return (
    <QueryView query={query}>
      {(data) => (
        <StudentTodayView
          studentName={student.fullName}
          today={today}
          days={homeWeek(today, data.lessons)}
          selected={selected}
          onSelect={setSelected}
          lessons={familyLessons(data.lessons, data.attendance, clock.now())}
          onSchedule={() => void navigate({ to: '/schedule' })}
          onAbsence={() => void navigate({ to: '/absence' })}
          onChat={() => void navigate({ to: '/chat' })}
          tests={<StudentTodayTests part="open" data={tests} />}
          lastResult={<StudentTodayTests part="last" data={tests} />}
          numbers={resultsOpen(student) && <TodayNumbers studentId={student.id} />}
        />
      )}
    </QueryView>
  );
}

/** M-STU-02 Dars jadvali. */
export function StudentSchedulePage() {
  return (
    <QueryView query={useCurrentStudent()} empty={NOT_LINKED}>
      {(student) => student && <FamilySchedule studentId={student.id} />}
    </QueryView>
  );
}

/**
 * M-STU-03 Oʻquvchi natijalari va testlari sahifasi.
 */
export function StudentResultsPage() {
  const studentQuery = useCurrentStudent();

  return (
    <QueryView query={studentQuery} empty={NOT_LINKED}>
      {(student) =>
        student &&
        (resultsOpen(student) ? (
          <StudentResultsInner studentId={student.id} />
        ) : (
          <ResultsLocked studentId={student.id} />
        ))
      }
    </QueryView>
  );
}

function StudentResultsInner({ studentId }: { studentId: string }) {
  const query = useStudentResults(studentId);
  const lessons = useMonthLessons(studentId).data;
  const today = useClock().today();
  if (isParentRequired(query.error)) return <ResultsLocked studentId={studentId} />;
  return (
    <QueryView query={query}>
      {/* 41-band: PDF hisobot va «Onlayn testlar» havolasi yoʻq — testlar pastki menyuda. */}
      {(data) => <StudentResultsView stats={studentStats({ ...data, lessons }, today)} />}
    </QueryView>
  );
}
