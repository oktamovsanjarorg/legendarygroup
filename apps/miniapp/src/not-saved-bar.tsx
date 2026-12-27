import { useNavigate } from '@tanstack/react-router';
import { clearNotSaved, useNotSaved } from './data/not-saved.js';
import { NotSavedView } from './screens/teacher/not-saved.js';
import { useMe } from './session/session.js';

/** Rad etilgan davomat/baholar — faqat xodimda, hamma sahifa tepasida. */
export function NotSavedBar() {
  const items = useNotSaved();
  const navigate = useNavigate();
  const role = useMe().activeRole;
  if (role === 'student' || role === 'guardian') return null;
  return (
    <NotSavedView
      items={items}
      onDismiss={clearNotSaved}
      onOpen={({ lessonId: id }) =>
        void navigate(
          role === 'teacher'
            ? { to: '/lesson/$id', params: { id } }
            : { to: '/staff/lessons/$id/attendance', params: { id } },
        )
      }
    />
  );
}
