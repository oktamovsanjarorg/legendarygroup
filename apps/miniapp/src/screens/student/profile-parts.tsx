import type { StudentGuardian } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem } from '@lg/ui-tg';
import { UserRound } from 'lucide-react';

const sp = t.studentPanel;

/** T-265: ulangan ota-onalar — ism, kimi, botga ulanganmi (telefon oʻquvchiga koʻrinmaydi). */
export function GuardianRows({ guardians }: { guardians: readonly StudentGuardian[] }) {
  if (guardians.length === 0) return <ListItem title={sp.noGuardians} />;
  return guardians.map((g) => (
    <ListItem
      key={g.guardianId}
      before={<UserRound className="size-5" aria-hidden />}
      title={g.fullName}
      subtitle={t.studentCard.relations[g.relation]}
      after={
        <span className={g.linked ? 'text-success' : 'text-warning'}>
          {g.linked ? sp.guardianLinked : sp.guardianNotLinked}
        </span>
      }
    />
  ));
}
