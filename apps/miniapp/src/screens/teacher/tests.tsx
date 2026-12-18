import { formatDateShort, miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  ListItem,
  Section,
  StatusChip,
  useMainButton,
  useSecondaryButton,
} from '@lg/ui-tg';
import { FileSpreadsheet, FileUp, Trophy } from 'lucide-react';

export interface GroupTest {
  id: string;
  name: string;
  date: Date;
  maxScore: number;
  state: 'draft' | 'imported' | 'published';
  /** T-274: onlayn test — MT-14 sahifasi. */
  online?: boolean;
}

const CHIP = {
  draft: { tone: 'muted', label: t.tests.draft },
  imported: { tone: 'warning', label: t.tests.imported },
  published: { tone: 'success', label: t.tests.published },
} as const;

interface Props {
  groupName: string;
  tests: readonly GroupTest[];
  /** Test yaratish — faqat asosiy ustoz (test.manage, Q-62). */
  canManage: boolean;
  onCreate: () => void;
  /** T-274: onlayn test yaratish (MT-12). */
  onCreateOnline?: () => void;
  /** F-07: tayyor testni Excel/Word'dan yuklash. */
  onImportQuestions?: () => void;
  onOpen: (test: GroupTest) => void;
  /** T-214: e'lon qilingan test natijalari — o'rin, bo'limlar, PDF/Excel. */
  onResults?: (test: GroupTest) => void;
}

function Chips({ test }: { test: GroupTest }) {
  return (
    <span className="flex flex-wrap gap-1">
      <StatusChip tone={CHIP[test.state].tone}>{CHIP[test.state].label}</StatusChip>
      {test.online && <StatusChip tone="info">{t.onlineTeacher.onlineChip}</StatusChip>}
    </span>
  );
}

/** MainButton — oddiy test, ikkinchi tugma — onlayn test (T-274). */
function useCreateButtons(canManage: boolean, onCreate: () => void, onCreateOnline?: () => void) {
  useMainButton({ text: t.tests.create, onClick: onCreate, visible: canManage });
  useSecondaryButton({
    text: t.onlineTeacher.newOnline,
    onClick: () => onCreateOnline?.(),
    visible: canManage && Boolean(onCreateOnline),
  });
}

function ImportButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-2 flex min-h-11 items-center gap-2 rounded-xl bg-surface-alt px-4 font-semibold text-link"
    >
      <FileUp className="size-5 shrink-0" aria-hidden />
      {t.questionTest.importButton}
    </button>
  );
}

function PublishedResults(p: {
  tests: readonly GroupTest[];
  onResults: (test: GroupTest) => void;
}) {
  if (p.tests.length === 0) return null;
  return (
    <Section title={t.tests.resultsSection}>
      {p.tests.map((x) => (
        <ListItem
          key={x.id}
          before={<Trophy className="size-5" aria-hidden />}
          title={x.name}
          subtitle={t.tests.resultsHint}
          chevron
          onClick={() => p.onResults(x)}
        />
      ))}
    </Section>
  );
}

/** MT-07 Testlar (FR-GRD-3). */
export function TestsView({
  groupName,
  tests,
  canManage,
  onCreate,
  onCreateOnline,
  onImportQuestions,
  onOpen,
  onResults,
}: Props) {
  const published = tests.filter((x) => x.state === 'published');
  useCreateButtons(canManage, onCreate, onCreateOnline);
  const importButton = canManage && onImportQuestions && (
    <ImportButton onClick={onImportQuestions} />
  );
  if (tests.length === 0)
    return (
      <>
        <EmptyState
          title={t.tests.empty}
          hint={canManage ? t.tests.emptyHint : t.tests.emptyHintAssistant}
        />
        <div className="flex flex-col pb-24">{importButton}</div>
      </>
    );
  return (
    <main className="flex flex-col gap-3 p-2 pt-3">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{t.tests.title}</h1>
        <p className="text-sm text-text-muted">{groupName}</p>
      </header>
      {importButton}
      <Section>
        {tests.map((x) => (
          <ListItem
            key={x.id}
            before={<FileSpreadsheet className="size-5" aria-hidden />}
            title={x.name}
            subtitle={
              <span className="flex flex-col items-start gap-1">
                {formatDateShort(x.date)} · {t.tests.maxScore.replace('{n}', String(x.maxScore))}
                <Chips test={x} />
              </span>
            }
            chevron
            onClick={() => onOpen(x)}
          />
        ))}
      </Section>
      {onResults && <PublishedResults tests={published} onResults={onResults} />}
    </main>
  );
}
