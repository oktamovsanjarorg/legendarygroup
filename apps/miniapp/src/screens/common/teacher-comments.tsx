import { formatDate, miniappMessages as t } from '@lg/i18n';
import { Avatar, Section } from '@lg/ui-tg';

export interface TeacherComment {
  id: string;
  date: Date;
  text: string;
  teacher: string;
}

/** «Ustoz izohi»: kim yozgani va qachon; faqat ota-onaga koʻrinadiganlari keladi (02 §3). */
export function TeacherComments({ comments }: { comments: readonly TeacherComment[] }) {
  if (comments.length === 0) return null;
  return (
    <Section title={t.simpleHome.comment}>
      {comments.map((c) => (
        <li key={c.id} className="flex gap-3 px-3.5 py-3">
          <Avatar name={c.teacher} />
          <div className="min-w-0 flex-1">
            <p className="text-base leading-snug break-words text-text">{c.text}</p>
            <p className="mt-0.5 text-sm text-text-muted">
              {c.teacher} · {formatDate(c.date, { withYear: false })}
            </p>
          </div>
        </li>
      ))}
    </Section>
  );
}
