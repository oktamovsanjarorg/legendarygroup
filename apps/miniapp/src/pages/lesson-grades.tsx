import { Navigate, useParams } from '@tanstack/react-router';
import { useMe } from '../session/session.js';

/**
 * Alohida baho sahifasi yo'q: davomat va baho bitta ekranda (ustoz — T-217, xodim — Sanjar
 * 2026-12-15). Eski havola dars ekraniga olib boradi.
 */
export function LessonGradesPage() {
  const { id } = useParams({ from: '/lesson/$id/grades' });
  const teacher = useMe().activeRole === 'teacher';
  return teacher ? (
    <Navigate to="/lesson/$id" params={{ id }} replace />
  ) : (
    <Navigate to="/staff/lessons/$id/attendance" params={{ id }} replace />
  );
}
