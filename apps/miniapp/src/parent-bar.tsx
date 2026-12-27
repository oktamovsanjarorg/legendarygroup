import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useParentMissing, useUnlockResults } from './data/parent-link.js';
import { ParentBarView } from './screens/student/parent-link.js';

/** Profildagi «Ota-onam» boʻlimi — ulash shu yerda. */
export const PARENT_SECTION_ID = 'parent-link';

/** BR-52: oʻquvchining hamma sahifasi tepasida, ota-onasi ulanguncha. */
export function ParentBar() {
  const missing = useParentMissing();
  useUnlockResults(missing);
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (!missing) return null;
  const link = () =>
    path === '/profile'
      ? document.getElementById(PARENT_SECTION_ID)?.scrollIntoView({ block: 'center' })
      : void navigate({ to: '/profile' });
  return <ParentBarView onLink={link} />;
}
