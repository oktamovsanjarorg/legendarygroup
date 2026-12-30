import { parseScoreText } from '@lg/contracts';
import { miniappMessages as t, scoreText } from '@lg/i18n';
import { Avatar, Section } from '@lg/ui-tg';
import { useState } from 'react';

const s = t.testScores;

/** T-311: test kuni guruhda bo'lgan o'quvchi (API `assertResults` bilan bir xil ro'yxat). */
export interface ScoreStudent {
  id: string;
  name: string;
  /** Excel va titul varaqdagi kod; tezkor testda ko'rsatilmaydi. */
  code?: number;
  /** Test kuni darsda yo'q edi — katak o'rniga «Kelmagan», bosilsa ochiladi. */
  absent?: boolean;
  /** Ro'yxatdan chiqqan (arxivlangan) o'quvchi: eski balli ko'rinadi, o'zgarmaydi. */
  locked?: boolean;
}

export interface ScoreItem {
  studentId: string;
  score: number;
}

type Draft = Readonly<Record<string, string>>;

/** Bo'sh — o'zgarish yo'q; 0..max (kasri «56,5» yoki «56.5») — to'g'ri; boshqasi — xato. */
export function parseScore(raw: string, max: number): number | null | 'invalid' {
  if (raw.trim() === '') return null;
  const n = parseScoreText(raw);
  return n !== null && n <= max ? n : 'invalid';
}

/** Qo'lda kiritilganlardan serverga yuboriladiganlar va xatolar. */
export function scoreChanges(draft: Draft, saved: Readonly<Record<string, number>>, max: number) {
  const items: ScoreItem[] = [];
  const invalid = new Set<string>();
  for (const [studentId, raw] of Object.entries(draft)) {
    const v = parseScore(raw, max);
    if (v === 'invalid') invalid.add(studentId);
    else if (v !== null && v !== saved[studentId]) items.push({ studentId, score: v });
  }
  return { items, invalid };
}

export function useScoreDraft(saved: Readonly<Record<string, number>>, max: number) {
  const [draft, setDraft] = useState<Draft>({});
  const set = (id: string, raw: string) => setDraft((d) => ({ ...d, [id]: raw }));
  const value = (id: string) => draft[id] ?? (saved[id] === undefined ? '' : scoreText(saved[id]));
  return { draft, set, value, reset: () => setDraft({}), ...scoreChanges(draft, saved, max) };
}

export type ScoreDraft = ReturnType<typeof useScoreDraft>;

/** Ustozning titul kodi — 1–999, umumiy raqam 10001 dan (T-128): diapazonlar kesishmaydi. */
const codeText = (code: number) => (code < 1000 ? s.code : s.number).replace('{n}', String(code));

/** Enter — keyingi oʻquvchi katagi: sichqonchasiz ketma-ket yoziladi. */
function focusNext(from: HTMLInputElement) {
  const cells = [...(from.closest('ul')?.querySelectorAll('input') ?? [])];
  cells[cells.indexOf(from) + 1]?.focus();
}

function ScoreCell(p: {
  student: ScoreStudent;
  draft: ScoreDraft;
  bad: boolean;
  readOnly: boolean;
}) {
  const { id, name, absent } = p.student;
  const [opened, setOpened] = useState(false);
  const value = p.draft.value(id);
  if (p.readOnly)
    return value === '' ? (
      <span className="text-[15px] text-text-muted">{absent ? s.absent : '—'}</span>
    ) : (
      <b className="text-[17px] text-text tabular-nums">{value}</b>
    );
  if (absent && !opened && value === '')
    return (
      <button
        type="button"
        aria-label={s.absentOpen.replace('{name}', name)}
        onClick={() => setOpened(true)}
        className="-my-2 -mr-2 min-h-11 px-2 text-[15px] text-text-muted active:opacity-60"
      >
        {s.absent}
      </button>
    );
  const border = p.bad ? 'border-danger' : value === '' ? 'border-border' : 'border-primary';
  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      // «Kelmagan» bosilgach — darrov yozish uchun.
      autoFocus={opened}
      aria-label={s.input.replace('{name}', name)}
      aria-invalid={p.bad}
      value={value}
      onChange={(e) => p.draft.set(id, e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && focusNext(e.currentTarget)}
      className={`h-11 w-18 rounded-xl border-[1.5px] bg-bg text-center text-[17px] font-semibold tabular-nums outline-none focus:ring-3 focus:ring-primary/20 ${border} ${
        p.bad ? 'text-danger' : 'text-link'
      }`}
    />
  );
}

/** T-556 MT-08: har qatorda ism, titul kodi va ball katagi. */
export function ScoresSection(p: {
  students: readonly ScoreStudent[];
  maxScore: number;
  draft: ScoreDraft;
  footer?: string;
  readOnly?: boolean;
}) {
  return (
    <Section footer={p.footer} columns>
      {p.students.length === 0 && <li className="p-3.5 text-[15px] text-text-muted">{s.empty}</li>}
      {p.students.map((st) => {
        const bad = p.draft.invalid.has(st.id);
        return (
          <li key={st.id} className="flex min-h-15 items-center gap-3 px-3.5 py-2">
            <Avatar name={st.name} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base leading-snug font-semibold break-words text-text">
                {st.name}
              </span>
              {bad ? (
                <span className="text-sm text-danger">
                  {s.range.replace('{max}', scoreText(p.maxScore))}
                </span>
              ) : (
                st.code !== undefined && (
                  <span className="text-sm text-text-muted">{codeText(st.code)}</span>
                )
              )}
            </span>
            <ScoreCell
              student={st}
              draft={p.draft}
              bad={bad}
              readOnly={p.readOnly === true || st.locked === true}
            />
          </li>
        );
      })}
    </Section>
  );
}
