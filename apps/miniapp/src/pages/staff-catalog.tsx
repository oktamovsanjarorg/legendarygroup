import type { Course, Room } from '@lg/contracts';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useStaffCall } from '../data/staff-call.js';
import { courseBody, courseForm, emptyCourse } from '../data/staff-catalog.js';
import { useCourses, useGroups, useOrgItem, useRooms } from '../data/staff-org.js';
import {
  type CatalogFilter,
  CatalogView,
  CourseFormView,
  courseRows,
  RoomFormView,
  roomRows,
} from '../screens/staff/catalog.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

/** MS-21 Kurslar va xonalar (T-150, T-572); eski `/staff/rooms` ham shu sahifa. */
export function StaffCoursesPage() {
  const navigate = useNavigate();
  const { permissions } = useMe();
  const [filter, setFilter] = useState<CatalogFilter>('active');
  const rooms = useRooms(filter);
  const groups = useGroups();
  const count = new Map<string, number>();
  for (const g of groups.data ?? []) count.set(g.course.id, (count.get(g.course.id) ?? 0) + 1);
  return (
    <QueryView query={useCourses(filter)}>
      {(courses) => (
        <QueryView query={rooms}>
          {(list) => (
            <CatalogView
              courses={courseRows(courses, count)}
              rooms={roomRows(list)}
              filter={filter}
              onFilter={setFilter}
              onCourse={(id) => void navigate({ to: '/staff/courses/$id', params: { id } })}
              onRoom={(id) => void navigate({ to: '/staff/rooms/$id', params: { id } })}
              onAddCourse={() => void navigate({ to: '/staff/courses/new' })}
              onAddRoom={() => void navigate({ to: '/staff/rooms/new' })}
              onHolidays={
                permissions.includes('lesson.manage')
                  ? () => void navigate({ to: '/staff/holidays' })
                  : undefined
              }
            />
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

/** Saqlash/arxivlash: muvaffaqiyatda ro'yxatga qaytadi. */
function useCatalogSave(kind: 'courses' | 'rooms', id?: string) {
  const navigate = useNavigate();
  const call = useStaffCall();
  const back = () => void navigate({ to: '/staff/courses', replace: true });
  return {
    call,
    save: (body: object) =>
      call.mutate(
        id ? { path: `/${kind}/${id}`, method: 'PATCH', body } : { path: `/${kind}`, body },
        { onSuccess: back },
      ),
    archive: (archived: boolean) =>
      call.mutate(
        { path: `/${kind}/${id}/${archived ? 'restore' : 'archive'}` },
        { onSuccess: back },
      ),
  };
}

function CourseEditor({ course }: { course?: Course }) {
  const { call, save, archive } = useCatalogSave('courses', course?.id);
  const [form, setForm] = useState(() => (course ? courseForm(course) : emptyCourse));
  const archived = Boolean(course?.archivedAt);
  return (
    <>
      <ErrorNotice error={call.error} />
      <CourseFormView
        {...(course && { name: course.name })}
        form={form}
        saving={call.isPending}
        onForm={setForm}
        onSave={() => save(courseBody(form))}
        archived={archived}
        onArchive={course && (() => archive(archived))}
      />
    </>
  );
}

function RoomEditor({ room }: { room?: Room }) {
  const { call, save, archive } = useCatalogSave('rooms', room?.id);
  const archived = Boolean(room?.archivedAt);
  return (
    <>
      <ErrorNotice error={call.error} />
      <RoomFormView
        {...(room && { name: room.name })}
        initial={{ name: room?.name ?? '', capacity: room?.capacity ?? 15 }}
        saving={call.isPending}
        onSave={save}
        archived={archived}
        onArchive={room && (() => archive(archived))}
      />
    </>
  );
}

export const StaffCourseNewPage = () => <CourseEditor />;
export const StaffRoomNewPage = () => <RoomEditor />;

export function StaffCoursePage() {
  const { id } = useParams({ from: '/staff/courses/$id' });
  return (
    <QueryView query={useOrgItem<Course>('courses', id)}>
      {(x) => <CourseEditor course={x} />}
    </QueryView>
  );
}

export function StaffRoomPage() {
  const { id } = useParams({ from: '/staff/rooms/$id' });
  return (
    <QueryView query={useOrgItem<Room>('rooms', id)}>{(x) => <RoomEditor room={x} />}</QueryView>
  );
}
