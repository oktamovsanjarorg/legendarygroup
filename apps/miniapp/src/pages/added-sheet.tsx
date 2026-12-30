import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { CalendarCog, Check, UserPlus, UserRound } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useStudentCodes } from '../data/titul-code.js';
import { StudentInvite } from './invite.js';

const c = t.invites;

interface AddedStudent {
  id: string;
  name: string;
  /** Guruhsiz qoʻshilgan boʻlsa — yoʻq. */
  group: string | null;
}

function Head({ student }: { student: AddedStudent }) {
  const code = useStudentCodes(student.id).data?.items[0]?.code;
  return (
    <header className="flex items-center gap-3 px-1">
      <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-success text-white">
        <Check className="size-6" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <h2 className="text-lg leading-snug font-bold break-words text-text">
          {c.added.replace('{name}', student.name)}
        </h2>
        {student.group && (
          <span className="text-[15px] break-words text-text-muted">
            {code
              ? c.addedCode.replace('{group}', student.group).replace('{code}', String(code))
              : student.group}
          </span>
        )}
      </span>
    </header>
  );
}

/**
 * Oʻquvchi qoʻshildi (T-558): QR darhol tayyor. `onSetup` — avval kelgan oʻquvchi: oʻtgan oylar
 * belgilanmaguncha hisob ochilmaydi, shuning uchun oʻsha qadam birinchi turadi.
 */
function AddedSheet(p: {
  student: AddedStudent;
  onMore?: (() => void) | undefined;
  onCard: () => void;
  onSetup?: (() => void) | undefined;
}) {
  return (
    <BottomSheet
      cards
      wide
      label={c.added.replace('{name}', p.student.name)}
      onClose={p.onSetup ?? p.onCard}
    >
      <Head student={p.student} />
      <StudentInvite id={p.student.id} name={p.student.name} />
      <Section>
        {p.onSetup ? (
          <ListItem
            before={<ToneIcon icon={CalendarCog} tone="amber" />}
            title={c.setup}
            subtitle={c.setupHint}
            chevron
            onClick={p.onSetup}
          />
        ) : (
          p.onMore && (
            <ListItem
              before={<ToneIcon icon={UserPlus} tone="violet" />}
              title={c.more}
              subtitle={c.moreHint}
              chevron
              onClick={p.onMore}
            />
          )
        )}
        {!p.onSetup && (
          <ListItem
            before={<ToneIcon icon={UserRound} tone="blue" />}
            title={c.openCard}
            chevron
            onClick={p.onCard}
          />
        )}
      </Section>
    </BottomSheet>
  );
}

/**
 * Qoʻshilgach ochiladigan oyna: `show` — natija keldi, `open` — forma tugmasi yashirinadi.
 * `onMore` — roʻyxat bilan qoʻshish (forma tozalanadi); `past` — oʻtgan oylarni belgilash kerak.
 */
export function useAddedSheet(p: { onMore?: () => void; past?: boolean } = {}) {
  const navigate = useNavigate();
  const [added, setAdded] = useState<AddedStudent | null>(null);
  const go = (to: '/staff/student/$id' | '/staff/student/$id/setup') => () =>
    added && void navigate({ to, params: { id: added.id }, replace: true });
  const { onMore } = p;
  return {
    show: setAdded,
    open: added !== null,
    sheet: added && (
      <AddedSheet
        student={added}
        onMore={
          onMore &&
          (() => {
            onMore();
            setAdded(null);
          })
        }
        onCard={go('/staff/student/$id')}
        onSetup={p.past ? go('/staff/student/$id/setup') : undefined}
      />
    ),
  };
}
