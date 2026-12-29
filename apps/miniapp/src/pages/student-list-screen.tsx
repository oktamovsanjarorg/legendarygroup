import { useState } from 'react';
import { useCourses, useGroups } from '../data/staff-org.js';
import { groupOptions, subjectOptions } from '../data/student-filter-options.js';
import { DEFAULT_FILTERS, useStudentCounts, useStudentList } from '../data/staff-students.js';
import type { StudentHit } from '../screens/staff/search.js';
import { StudentListView } from '../screens/staff/student-list.js';
import { ErrorNotice } from './notice.js';

/** MS-04 «Oʻquvchilar» (T-177, T-178): qidirmasdan ham hammasi koʻrinadi; fan, tartib, arxiv. */
export function StudentListScreen(p: { onOpen: (s: StudentHit) => void }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const list = useStudentList(filters);
  const counts = useStudentCounts(filters).data;
  const courses = useCourses();
  const groups = useGroups('current').data ?? [];
  return (
    <>
      <ErrorNotice error={list.error ?? courses.error} />
      <StudentListView
        filters={filters}
        counts={counts}
        courses={courses.data ?? []}
        subjects={subjectOptions(groups)}
        groups={groupOptions(groups, filters)}
        items={list.data ?? []}
        loading={list.isPending}
        refreshing={list.isPlaceholderData}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onFilters={setFilters}
        onMore={() => void list.fetchNextPage()}
        onOpen={p.onOpen}
      />
    </>
  );
}
