import { useNavigate } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { useGuardianCoverage } from '../data/staff-parentless.js';
import { ParentlessView } from '../screens/staff/parentless.js';

/** F-01 «Ota-onasi botda yoʻq» (Q-9 a). */
export function StaffParentlessPage() {
  const navigate = useNavigate();
  return (
    <QueryView query={useGuardianCoverage()}>
      {(data) => (
        <ParentlessView
          data={data}
          onGroup={(id) => void navigate({ to: '/staff/parentless/$id', params: { id } })}
          onStudent={(id) => void navigate({ to: '/staff/student/$id', params: { id } })}
        />
      )}
    </QueryView>
  );
}
