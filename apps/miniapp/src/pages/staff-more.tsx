import { miniappMessages as t } from '@lg/i18n';
import { useNavigate } from '@tanstack/react-router';
import { useMenuCounts } from '../data/menu-counts.js';
import { type StaffMenuItem, staffMenuFor } from '../data/staff-menu.js';
import { useGroups } from '../data/staff-org.js';
import { useTeacherTests } from '../data/teacher-tests.js';
import { OTHER_PATH } from '../phone-nav.js';
import { StaffMoreView, StaffOtherView } from '../screens/staff/more.js';
import { useMe } from '../session/session.js';

const m = t.staffMore;

/** MS-06 Yana (T-545): sonlar kelguncha band izohsiz turadi — menyu hech narsani kutmaydi. */
export function StaffMorePage() {
  const me = useMe();
  const navigate = useNavigate();
  const counts = useMenuCounts(me);
  const can = (p: string) => me.permissions.includes(p);
  const groups = useGroups('current', can('group.view')).data?.length;
  const open = useTeacherTests(undefined, can('test.manage')).data?.filter(
    (x) => x.state === 'open',
  ).length;
  const some = (n: number | undefined, text: string) =>
    n ? text.replace('{n}', String(n)) : undefined;
  return (
    <StaffMoreView
      menu={staffMenuFor(me.permissions)}
      who={`${me.fullName} · ${t.roles[me.activeRole]}`}
      counts={counts}
      notes={{ ...m.hints, groups: some(groups, m.groupCount), tests: some(open, m.openTests) }}
      onOpen={(item) => void navigate({ to: item.to })}
      onOther={() => void navigate({ to: OTHER_PATH })}
    />
  );
}

/** «Boshqa imkoniyatlar»: kam ishlatiladigan bandlar va qidiruv. */
export function StaffOtherPage() {
  const me = useMe();
  const navigate = useNavigate();
  return (
    <StaffOtherView
      menu={staffMenuFor(me.permissions)}
      counts={useMenuCounts(me)}
      onOpen={(item: StaffMenuItem) => void navigate({ to: item.to })}
    />
  );
}
