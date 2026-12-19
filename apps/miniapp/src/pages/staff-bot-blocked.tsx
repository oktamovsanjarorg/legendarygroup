import { useNavigate } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { useBotBlocked } from '../data/staff-bot-blocked.js';
import { BotBlockedView } from '../screens/staff/bot-blocked.js';

/** T-523 «Botni bloklaganlar» (Xabarlar ichida). */
export function StaffBotBlockedPage() {
  const navigate = useNavigate();
  return (
    <QueryView query={useBotBlocked()}>
      {(data) => (
        <BotBlockedView
          items={data.items}
          onOpen={(id) => void navigate({ to: '/staff/student/$id', params: { id } })}
        />
      )}
    </QueryView>
  );
}
