import type { PaperRosterItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Avatar, EmptyState, ListItem, Section, TextField, useMainButton } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { keyCells } from '../../data/teacher-online-map.js';

const m = t.onlineTeacher;

interface Props {
  title: string;
  questionCount: number;
  variants: number;
  roster: readonly PaperRosterItem[];
  saving?: boolean;
  /** Saqlanmagan oʻquvchilar: id → sabab. */
  failed: ReadonlyMap<string, string>;
  /** `done` — server qabul qilgan qatorlarni tozalash uchun. */
  onSave: (
    rows: { studentId: string; answers: string }[],
    done: (entered: readonly string[]) => void,
  ) => void;
  /** Excel bloki (shablon, fayl) va undan keyingi xabarlar — roʻyxatdan keyin. */
  excel?: ReactNode;
}

interface RowProps {
  r: PaperRosterItem;
  questionCount: number;
  variants: number;
  draft: string | undefined;
  open: boolean;
  error: string | undefined;
  onOpen: () => void;
  onDraft: (text: string) => void;
}

/** «a c b — a»: javoblar qanday oʻqilgani shu yerda koʻrinadi. */
const spaced = (text: string, total: number, variants: number): string =>
  keyCells(text, total, variants)
    .map((c) => c ?? '—')
    .join(' ');

function Action({ r, total }: { r: PaperRosterItem; total: number }) {
  if (r.status === 'started') return null;
  if (r.score)
    return (
      <span className="text-[17px] font-bold text-text tabular-nums">
        {r.score.correct}/{total}
      </span>
    );
  return (
    <span className="rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-link">
      {m.paperWrite}
    </span>
  );
}

/** Oʻquvchi qatori; bosilsa ostida javob maydoni ochiladi. */
function Row({ r, questionCount, variants, draft, open, error, onOpen, onDraft }: RowProps) {
  const busy = r.status === 'started';
  const text = draft ?? r.answers ?? '';
  const answered = text.trim() ? spaced(text, questionCount, variants) : m.paperAsk;
  return (
    <>
      <ListItem
        before={<Avatar name={r.fullName} />}
        title={r.fullName}
        subtitle={
          <span className={error ? 'text-danger' : 'break-words'}>
            {error ?? (busy ? m.paperInProgress : answered)}
          </span>
        }
        after={<Action r={r} total={questionCount} />}
        {...(busy ? {} : { onClick: onOpen })}
      />
      {open && !busy && (
        <li className="px-3.5 pb-3">
          <TextField
            label={m.keyLabel}
            value={text}
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            onChange={(e) => onDraft(e.target.value)}
          />
        </li>
      )}
    </>
  );
}

/** Yozilgan va saqlanganidan farq qiladigan qatorlar. */
const changedRows = (roster: readonly PaperRosterItem[], drafts: ReadonlyMap<string, string>) =>
  roster.flatMap((r) => {
    const answers = drafts.get(r.studentId)?.trim();
    return answers && answers !== r.answers && r.status !== 'started'
      ? [{ studentId: r.studentId, answers }]
      : [];
  });

/**
 * T-279/T-613 (FR-TST-7) Qogʻoz test: har oʻquvchi ismi ostiga javoblar qatori yoziladi, hammasi bitta tugma
 * bilan saqlanadi.
 */
export function PaperAnswersView(p: Props) {
  const [drafts, setDrafts] = useState<ReadonlyMap<string, string>>(new Map());
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = changedRows(p.roster, drafts);
  useMainButton({
    text: rows.length ? m.paperSaveN.replace('{n}', String(rows.length)) : m.paperSave,
    onClick: () =>
      p.onSave(rows, (entered) => {
        setDrafts((d) => new Map([...d].filter(([id]) => !entered.includes(id))));
        setOpenId(null);
      }),
    disabled: rows.length === 0,
    loading: p.saving,
  });
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{m.paperTitle}</h1>
        <p className="text-[15px] break-words text-text-muted">
          {p.title} ·{' '}
          {t.testsHub.questions.replace('{n}', String(p.questionCount)).replace(' ', '\u00a0')}
        </p>
      </header>
      {p.roster.length === 0 ? (
        <EmptyState title={m.paperEmpty} />
      ) : (
        <Section>
          {p.roster.map((r) => (
            <Row
              key={r.studentId}
              r={r}
              questionCount={p.questionCount}
              variants={p.variants}
              draft={drafts.get(r.studentId)}
              open={openId === r.studentId}
              error={p.failed.get(r.studentId)}
              onOpen={() => setOpenId(r.studentId)}
              onDraft={(text) => setDrafts((d) => new Map(d).set(r.studentId, text))}
            />
          ))}
        </Section>
      )}
      {p.excel}
      <p className="px-1 text-sm text-text-muted">{m.paperHint}</p>
    </main>
  );
}
