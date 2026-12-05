import { errorText } from '@lg/ui-core';
import { ForbiddenState } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroup } from '../data/teacher.js';
import { useLinkUtest } from '../data/tests.js';
import { type UtestLinkInput, UtestLinkView } from '../screens/teacher/utest-link.js';
import { useMe } from '../session/session.js';
import { useOnline } from '../use-online.js';

/** MT-07b utest testini ulash — faqat asosiy ustoz (Q-62, Q-128); ulangach MT-08 ga o'tadi. */
export function TeacherUtestLinkPage() {
  const { id } = useParams({ from: '/group/$id/tests/utest' });
  const me = useMe();
  const clock = useClock();
  const online = useOnline();
  const navigate = useNavigate();
  const groupQuery = useTeacherGroup(id, me.id);
  const link = useLinkUtest(id);

  const submit = (input: UtestLinkInput) => {
    if (!online || link.isPending) return;
    link.mutate(input, {
      onSuccess: (res) =>
        void navigate({
          to: '/group/$id/tests/$testId/import',
          params: { id, testId: res.test.id },
          replace: true,
        }),
    });
  };

  return (
    <QueryView query={groupQuery}>
      {(d) =>
        d?.group.role !== 'main' ? (
          <ForbiddenState onHome={() => void navigate({ to: '/' })} />
        ) : (
          <UtestLinkView
            groupName={d.group.name}
            defaultDate={clock.today()}
            linking={link.isPending}
            error={link.error ? errorText(link.error) : undefined}
            onSubmit={submit}
          />
        )
      }
    </QueryView>
  );
}
