import { HelpView } from '../screens/staff/help.js';
import { useMe } from '../session/session.js';

/** MS-34 Yordam (T-163). */
export function StaffHelpPage() {
  return <HelpView permissions={useMe().permissions} />;
}
