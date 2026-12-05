import { useNavigate, useParams } from '@tanstack/react-router';
import { useEffect } from 'react';
import { QueryView } from '../data/query-view.js';
import { useImportTarget } from '../data/tests.js';

/** B-04 deep link `imp_<importId>`: import qaysi testniki → MT-08 (fayl bilan). */
export function TeacherImportLinkPage() {
  const { importId } = useParams({ from: '/imports/$importId' });
  const navigate = useNavigate();
  const target = useImportTarget(importId);
  useEffect(() => {
    if (!target.data) return;
    void navigate({
      to: '/group/$id/tests/$testId/import/$importId',
      params: { id: target.data.groupId, testId: target.data.testId, importId },
      replace: true,
    });
  }, [target.data, importId, navigate]);
  return <QueryView query={target}>{() => null}</QueryView>;
}
