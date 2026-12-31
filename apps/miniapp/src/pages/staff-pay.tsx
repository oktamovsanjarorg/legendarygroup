import { useNavigate, useParams } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { useStudentCard } from '../data/staff.js';
import { PanelPage } from '../screens/common/panel-button.js';
import { PayPanel } from './pay-panel.js';

/** MS-07 (T-131, T-560): oʻquvchi kartasidan — toʻlov oynasi, alohida sahifada. */
export function StaffPayPage() {
  const { id } = useParams({ from: '/staff/student/$id/pay' });
  const navigate = useNavigate();
  const back = () => void navigate({ to: '/staff/student/$id', params: { id }, replace: true });
  return (
    <QueryView query={useStudentCard(id)}>
      {(d) => (
        <>
          <main className="mx-auto flex w-full max-w-lg flex-col gap-3 px-3.5 pt-3 pb-6">
            <PanelPage>
              <PayPanel target={{ id, name: d.hit.name }} onClose={back} />
            </PanelPage>
          </main>
        </>
      )}
    </QueryView>
  );
}
