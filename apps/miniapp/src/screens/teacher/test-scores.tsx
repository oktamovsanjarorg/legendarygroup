import { miniappMessages as t } from '@lg/i18n';
import { Section, type useMainButton } from '@lg/ui-tg';
import { useState } from 'react';

/** T-311: test kuni guruhda bo'lgan o'quvchi (API `assertResults` bilan bir xil ro'yxat). */
export interface ScoreStudent {
  id: string;
  name: string;
}

export interface ScoreItem {
  studentId: string;
  score: number;
}

export interface ManualScores {
  students: readonly ScoreStudent[];
  /** Serverdagi natijalar: studentId → ball. */
  saved: Readonly<Record<string, number>>;
  saving: boolean;
  onSave: (items: ScoreItem[]) => void;
}

type Draft = Readonly<Record<string, string>>;

/** Bo'sh — o'zgarish yo'q; butun son 0..max — to'g'ri; boshqasi — xato. */
export function parseScore(raw: string, max: number): number | null | 'invalid' {
  const v = raw.trim();
  if (v === '') return null;
  if (!/^\d{1,4}$/.test(v)) return 'invalid';
  const n = Number(v);
  return n <= max ? n : 'invalid';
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
  const value = (id: string) => draft[id] ?? (saved[id] === undefined ? '' : String(saved[id]));
  return { draft, set, value, reset: () => setDraft({}), ...scoreChanges(draft, saved, max) };
}

export type ScoreDraft = ReturnType<typeof useScoreDraft>;

/** T-311 MT-08: ballarni qo'lda kiritish — Excel'siz, guruh ro'yxati bo'yicha. */
export function ScoresSection(p: {
  students: readonly ScoreStudent[];
  maxScore: number;
  draft: ScoreDraft;
}) {
  const s = t.testScores;
  return (
    <Section title={s.title} footer={s.hint.replace('{max}', String(p.maxScore))}>
      {p.students.length === 0 && <p className="p-3 text-sm text-text-muted">{s.empty}</p>}
      {p.students.map((st) => {
        const bad = p.draft.invalid.has(st.id);
        return (
          <label
            key={st.id}
            className="flex min-h-12 items-center justify-between gap-3 px-3 py-1.5"
          >
            <span className="min-w-0 flex-1 truncate text-text">{st.name}</span>
            <span className="flex items-center gap-1 text-sm text-text-muted">
              <input
                inputMode="numeric"
                aria-label={s.input.replace('{name}', st.name)}
                aria-invalid={bad}
                value={p.draft.value(st.id)}
                onChange={(e) => p.draft.set(st.id, e.target.value)}
                className={`w-16 rounded-lg border bg-bg px-2 py-1.5 text-right text-base text-text ${
                  bad ? 'border-danger' : 'border-border'
                }`}
              />
              / {p.maxScore}
            </span>
          </label>
        );
      })}
    </Section>
  );
}

type ButtonOptions = Parameters<typeof useMainButton>[0];

function manualButton(m: ManualScores, draft: ScoreDraft): ButtonOptions {
  const bad = draft.invalid.size > 0;
  const n = draft.items.length;
  return {
    text: bad ? t.testScores.fixFirst : t.testScores.save.replace('{n}', String(n)),
    onClick: () => m.onSave(draft.items),
    disabled: bad,
    loading: m.saving,
    visible: n > 0 || bad,
  };
}

/**
 * T-311: Excel ko'rib chiqilmayotganda qo'lda kiritish. MainButton bitta: `button` berilsa
 * import tugmasi o'rniga shu ishlaydi.
 */
export function useManualEntry(p: {
  scores?: ManualScores;
  manage: boolean;
  reviewing?: boolean;
  maxScore: number;
}) {
  const draft = useScoreDraft(p.scores?.saved ?? {}, p.maxScore);
  const manual = p.manage && p.reviewing !== true && p.scores ? p.scores : null;
  return {
    manual,
    draft,
    maxScore: p.maxScore,
    excelTitle: manual ? t.testScores.excel : undefined,
    button: manual ? manualButton(manual, draft) : null,
  };
}

export function ManualEntry({ entry }: { entry: ReturnType<typeof useManualEntry> }) {
  if (!entry.manual) return null;
  return (
    <ScoresSection students={entry.manual.students} maxScore={entry.maxScore} draft={entry.draft} />
  );
}
