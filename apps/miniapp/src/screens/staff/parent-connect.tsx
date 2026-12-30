import type { ParentConnectStudent, StudentJoinRequestItem } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import { strongOf } from './join-requests.js';

const c = t.parentConnect;

/** Guruh QR'i, «N tadan M tasi kirdi» va qoʻshilganlar; roʻyxatda topilmaganlar tepada. */
export function ParentConnectView(props: {
  name: string;
  /** QR yoki uning oʻrnidagi holat (yuklanmoqda, xato, oʻchirilgan). */
  qr: ReactNode;
  /** `undefined` — hali kelmadi. Tartib serverniki: oxirgi kirgan birinchi. */
  students: readonly ParentConnectStudent[] | undefined;
  unknown: readonly StudentJoinRequestItem[];
  busy: boolean;
  onAdd: (r: StudentJoinRequestItem) => void;
  onWho: (r: StudentJoinRequestItem) => void;
  onStudent: (studentId: string) => void;
}) {
  const joined = props.students?.filter((s) => s.onBot) ?? [];
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-center text-2xl font-bold break-words text-text">{props.name}</h1>
      {props.qr}
      {props.students && (
        <p aria-live="polite" className="text-center text-base text-text">
          {c.count
            .replace('{total}', String(props.students.length))
            .replace('{n}', String(joined.length))}
        </p>
      )}
      {joined.length + props.unknown.length > 0 && (
        <Section>
          {props.unknown.map((r) => {
            const who = strongOf(r).length > 0;
            return (
              <ListItem
                key={r.id}
                before={<Avatar name={r.fullName} />}
                title={r.fullName}
                subtitle={formatPhone(r.phone)}
                after={<span className="font-semibold text-link">{who ? c.who : c.add}</span>}
                disabled={props.busy}
                onClick={() => (who ? props.onWho(r) : props.onAdd(r))}
              />
            );
          })}
          {joined.map((s) => (
            <ListItem
              key={s.studentId}
              before={<Avatar name={s.fullName} />}
              title={s.fullName}
              subtitle={s.parentOnBot ? c.parentOn : undefined}
              chevron
              onClick={() => props.onStudent(s.studentId)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}
