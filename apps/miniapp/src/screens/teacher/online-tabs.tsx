import type { OnlineTestView, TestAnalysisView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { KeyRound, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Note, QuestionBar } from './online-results.js';

const m = t.onlineTeacher;

/** «Savollar» (T-555): fayl, kalit va har savolni necha foiz toʻgʻri topgani. */
export function QuestionsTab(p: {
  test: OnlineTestView;
  analysis: TestAnalysisView;
  file: ReactNode;
  onEditKey: () => void;
}) {
  const { test, analysis } = p;
  return (
    <>
      {p.file}
      <Section>
        <ListItem
          before={<ToneIcon icon={KeyRound} tone="amber" />}
          title={m.keyTitle}
          subtitle={m.keyPreview
            .replace('{done}', String(test.keyCount))
            .replace('{total}', String(test.questionCount))}
          chevron
          onClick={p.onEditKey}
        />
      </Section>
      <Section title={m.allQuestions} note={m.correctNote} columns>
        {analysis.attempts === 0 ? (
          <Note>{m.nobodyDone}</Note>
        ) : (
          [...analysis.questions]
            .sort((a, b) => a.q - b.q)
            .map((q) => <QuestionBar key={q.q} q={q} />)
        )}
      </Section>
    </>
  );
}

/** «Kimga» (T-555): test berilgan guruhlar va oʻquvchilar; qoʻshish — alohida sahifada. */
export function WhomTab({ test, onWhom }: { test: OnlineTestView; onWhom: () => void }) {
  const { groups, students } = test.targets;
  return (
    <Section title={groups.length + students.length === 0 ? t.testsHub.nobodyYet : m.whomTitle}>
      {groups.map((g) => (
        <ListItem key={g.id} before={<ToneIcon icon={Users} tone="blue" />} title={g.name} />
      ))}
      {students.map((s) => (
        <ListItem key={s.id} before={<Avatar name={s.fullName} size="sm" />} title={s.fullName} />
      ))}
      <ListItem title={<span className="text-link">{m.whomAdd}</span>} onClick={onWhom} />
    </Section>
  );
}
