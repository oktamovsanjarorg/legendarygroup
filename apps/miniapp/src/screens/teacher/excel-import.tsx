import type { ExcelImportView, UpdateExcelImportRequest } from '@lg/contracts';
import { miniappMessages as t, scoreText, testExcelMessages } from '@lg/i18n';
import {
  ActionSheet,
  EmptyState,
  ListItem,
  RowField,
  Section,
  TextArea,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { ClipboardCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { toImportRows } from '../../data/tests-map.js';
import { type Decide, ImportReview, reviewCounts } from './import-review.js';

const m = t.excelImport;
const MAX_SCORE = 1000;

export interface ExcelImportProps {
  view: ExcelImportView;
  /** Bugun (`YYYY-MM-DD`): test sanasi bundan keyin boʻlmaydi. */
  today: string;
  decisions: ReadonlyMap<number, 'accept' | 'reject'>;
  onDecide: Decide;
  online: boolean;
  busy: boolean;
  errors: readonly string[];
  onUpdate: (change: UpdateExcelImportRequest) => void;
  onSave: () => void;
  /** Saqlangan (yoki shu fayldan avval ochilgan) test. */
  onOpenTest: (testId: string) => void;
}

const facts = (v: ExcelImportView) =>
  [
    v.groups.map((g) => g.name).join(', '),
    v.questionCount && t.testsHub.questions.replace('{n}', String(v.questionCount)),
  ]
    .filter(Boolean)
    .join(' · ');

const Warn = ({ children }: { children: string }) => (
  <p role="status" className="rounded-xl bg-warning-bg p-3 text-[15px] text-warning">
    {children}
  </p>
);

/** Guruh tanlash: fayldagi oʻquvchilar uchraydigan guruhlar, koʻpidan boshlab; oxirida — hammasi. */
function groupChoices({ groupOptions }: ExcelImportView) {
  const one = groupOptions.map((g) => ({ key: g.id, ids: [g.id], name: g.name, count: g.count }));
  if (one.length < 2) return one;
  const all = { key: 'all', ids: one.map((g) => g.key), name: m.allGroups, count: null };
  return [...one, all];
}

const countText = (n: number) => m.groupCount.replace('{n}', String(n));

function PickGroup({ view, onUpdate }: Pick<ExcelImportProps, 'view' | 'onUpdate'>) {
  return (
    <Section title={m.pickGroup}>
      {groupChoices(view).map((g) => (
        <ListItem
          key={g.key}
          before={<ToneIcon icon={Users} tone="blue" />}
          title={g.name}
          subtitle={g.count === null ? undefined : countText(g.count)}
          chevron
          onClick={() => onUpdate({ groupIds: g.ids })}
        />
      ))}
    </Section>
  );
}

/** Kalit faylda yoʻq: yozish yoki kaliti bor testdan olish. */
function KeyForm(p: ExcelImportProps) {
  const [text, setText] = useState('');
  useMainButton({
    text: m.saveKey,
    onClick: () => p.onUpdate({ key: text.trim() }),
    disabled: !p.online || !text.trim(),
    loading: p.busy,
  });
  return (
    <>
      <TextArea
        label={m.keyTitle}
        rows={3}
        value={text}
        maxLength={2000}
        autoCapitalize="none"
        autoCorrect="off"
        onChange={(e) => setText(e.target.value)}
      />
      <p className="-mt-2 px-1 text-sm text-text-muted">
        {m.keyHint.replace('{n}', String(p.view.questionCount ?? 0))}
      </p>
      {p.view.keyTests.length > 0 && (
        <Section title={m.keyFrom}>
          {p.view.keyTests.map((x) => (
            <ListItem
              key={x.id}
              before={<ToneIcon icon={ClipboardCheck} tone="amber" />}
              title={x.title}
              chevron
              onClick={() => p.onUpdate({ keyTestId: x.id })}
            />
          ))}
        </Section>
      )}
    </>
  );
}

/** Maydon tark etilganda saqlanadi; notoʻgʻri yoki oʻzgarmagan qiymat yuborilmaydi. */
function Field(p: {
  label: string;
  value: string;
  type?: 'date';
  max?: string;
  numeric?: boolean;
  ok: (text: string) => boolean;
  onCommit: (text: string) => void;
}) {
  const [text, setText] = useState(p.value);
  const commit = () => {
    const next = text.trim();
    if (next === p.value) return;
    if (p.ok(next)) p.onCommit(next);
    else setText(p.value);
  };
  return (
    <RowField
      label={p.label}
      type={p.type ?? 'text'}
      value={text}
      max={p.max}
      maxLength={120}
      inputMode={p.numeric ? 'numeric' : undefined}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
    />
  );
}

/** Test nomi, sanasi, guruhi: fayldan olingan, saqlashdan oldin oʻzgartirsa boʻladi. */
function Details({ view: v, today, onUpdate }: ExcelImportProps) {
  const [picking, setPicking] = useState(false);
  const choices = groupChoices(v);
  return (
    <>
      <Section>
        <Field
          key={`t${v.title}`}
          label={m.name}
          value={v.title}
          ok={(x) => x.length > 0}
          onCommit={(title) => onUpdate({ title })}
        />
        <Field
          key={`d${v.date}`}
          label={m.date}
          type="date"
          value={v.date}
          max={today}
          ok={(x) => x !== '' && x <= today}
          onCommit={(date) => onUpdate({ date })}
        />
        {v.kind === 'scores' && (
          <Field
            key={`m${v.maxScore}`}
            label={m.max}
            value={scoreText(v.maxScore)}
            numeric
            ok={(x) => /^\d+$/.test(x) && Number(x) >= 1 && Number(x) <= MAX_SCORE}
            onCommit={(x) => onUpdate({ maxScore: Number(x) })}
          />
        )}
        {choices.length > 1 && (
          <ListItem
            title={m.group}
            subtitle={v.groups.map((g) => g.name).join(', ')}
            chevron
            onClick={() => setPicking(true)}
          />
        )}
      </Section>
      <ActionSheet
        open={picking}
        title={m.pickGroup}
        cancelLabel={t.attendance.cancel}
        onClose={() => setPicking(false)}
        actions={choices.map((g) => ({
          label: g.count === null ? g.name : `${g.name} · ${g.count}`,
          onSelect: () => (setPicking(false), onUpdate({ groupIds: g.ids })),
        }))}
      />
    </>
  );
}

const reviewRows = ({ view, decisions }: ExcelImportProps) => toImportRows(view.preview, decisions);

/** Bitta asosiy tugma: avval takliflar, keyin saqlash; yoziladigani qolmasa — testga oʻtish. */
function useReviewButton(p: ExcelImportProps) {
  const { pending, count } = reviewCounts(reviewRows(p));
  const { testId } = p.view;
  const done = testId !== null && !pending && count === 0;
  const save = pending ? t.testImport.resolveFirst : m.save.replace('{n}', String(count));
  useMainButton({
    text: done ? m.openTest : save,
    onClick: () => (done ? p.onOpenTest(testId) : p.onSave()),
    disabled: !p.online || (!done && (pending || count === 0)),
    loading: p.busy,
  });
}

function Review(p: ExcelImportProps) {
  const { view: v } = p;
  const rows = reviewRows(p);
  useReviewButton(p);
  return (
    <>
      {v.testId ? <Warn>{m.savedLeft}</Warn> : <Details {...p} />}
      {!v.testId &&
        v.notes.map((n) => (
          <Warn key={n}>{testExcelMessages.notes[n].replace('{max}', scoreText(v.maxScore))}</Warn>
        ))}
      <ImportReview rows={rows} maxScore={v.maxScore} onDecide={p.onDecide} />
    </>
  );
}

/** Fayl yopilgan: bekor qilingan yoki avval saqlangan — davomi yoʻq, faqat eski testga oʻtiladi. */
function Closed({ text, onOpen }: { text: string; onOpen?: () => void }) {
  useMainButton({ text: m.openTest, onClick: () => onOpen?.(), visible: onOpen !== undefined });
  return <EmptyState title={text} />;
}

function Body(p: ExcelImportProps) {
  const { view: v } = p;
  if (v.status === 'cancelled') return <Closed text={m.cancelled} />;
  if (v.duplicateOf) {
    const { testId, title } = v.duplicateOf;
    return (
      <Closed text={m.duplicate.replace('{title}', title)} onOpen={() => p.onOpenTest(testId)} />
    );
  }
  if (v.needs === 'students') return <EmptyState title={m.noStudents} hint={m.noStudentsHint} />;
  if (v.needs === 'group') return <PickGroup view={v} onUpdate={p.onUpdate} />;
  if (v.needs === 'key') return <KeyForm {...p} />;
  return <Review {...p} />;
}

/** MT-08 (T-584): botga yoki ilovaga yuklangan Excel fayl — kim topildi, kimni tasdiqlash kerak, saqlash. */
export function ExcelImportPageView(p: ExcelImportProps) {
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl leading-tight font-bold break-words text-text">{p.view.title}</h1>
        <p className="text-[15px] break-words text-text-muted">{facts(p.view)}</p>
      </header>
      {p.errors.length > 0 && (
        <ul role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <Body {...p} />
    </main>
  );
}
