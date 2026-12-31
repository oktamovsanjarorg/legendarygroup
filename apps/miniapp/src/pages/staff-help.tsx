import { useNavigate } from '@tanstack/react-router';
import { HelpView } from '../screens/staff/help.js';
import { useMe } from '../session/session.js';

/** MS-34 Qoʻllanma (T-163, T-627). */
export function StaffHelpPage() {
  const navigate = useNavigate();
  return <HelpView permissions={useMe().permissions} onOpen={(x) => void navigate({ to: x.to })} />;
}
