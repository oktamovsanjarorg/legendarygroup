import { GUARDIAN_RELATIONS, type GuardianLinkRequest, type StudentListRow } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  BottomSheet,
  ListItem,
  SearchField,
  Section,
  Segmented,
  TextArea,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { Relation } from '../../data/staff-links.js';
import { useSheetBack } from '../../sheet-back.js';
import { CallRow } from './call.js';
import { RadioRows } from './pick-kit.js';

const l = t.linkReq;

export const linkName = (r: GuardianLinkRequest) =>
  r.telegramUsername ? `${r.fullName} (@${r.telegramUsername})` : r.fullName;

interface LinkProps {
  req: GuardianLinkRequest;
  query: string;
  found: readonly StudentListRow[];
  saving: boolean;
  onQuery: (q: string) => void;
  onSave: (studentId: string, relation: Relation) => void;
  onReject: () => void;
}

const hint = (s: StudentListRow) =>
  [s.groups.map((g) => g.name).join(', ') || `LG-${s.code}`, s.guardian ? null : l.noParent]
    .filter(Boolean)
    .join(' · ');

/** Farzandini tanlash: qidirish → doira; qarindoshlik; pastda «… ga bogʻlash». */
export function LinkStudentView({ req, query, found, saving, ...on }: LinkProps) {
  const [student, setStudent] = useState<StudentListRow | null>(null);
  const [relation, setRelation] = useState<Relation>('mother');
  useMainButton({
    text: l.save.replace('{name}', student?.fullName ?? ''),
    visible: student !== null,
    loading: saving,
    onClick: () => student && on.onSave(student.id, relation),
  });
  // Qidiruv oʻzgarsa ham tanlangani roʻyxatda qoladi — koʻrinmagan bolaga bogʻlanib ketmasin.
  const rows = student && !found.some((s) => s.id === student.id) ? [student, ...found] : found;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6 desk:w-full desk:max-w-2xl">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{l.pickTitle}</h1>
        <p className="text-sm break-words text-text-muted">
          {linkName(req)} · {formatPhone(req.phone)}
        </p>
      </header>
      <Segmented<Relation>
        label={l.relation}
        value={relation}
        options={GUARDIAN_RELATIONS.map((r) => ({ value: r, label: t.studentCard.relations[r] }))}
        onChange={setRelation}
      />
      <SearchField
        value={query}
        placeholder={l.childName}
        clearLabel={l.cancel}
        onChange={on.onQuery}
      />
      {rows.length > 0 ? (
        <RadioRows
          label={l.student}
          value={student?.id ?? null}
          options={rows.map((s) => ({
            value: s.id,
            title: s.fullName,
            hint: hint(s),
            before: <Avatar name={s.fullName} />,
          }))}
          onChange={(id) => setStudent(rows.find((s) => s.id === id) ?? null)}
        />
      ) : (
        <p className="px-1 text-sm text-text-muted">{t.search.notFound}</p>
      )}
      <Section>
        <CallRow phone={req.phone} title={l.callAsk} />
        <ListItem
          before={<ToneIcon icon={X} tone="red" />}
          title={<span className="text-danger">{l.reject}</span>}
          subtitle={l.rejectRowHint}
          chevron
          onClick={on.onReject}
        />
      </Section>
    </main>
  );
}

/** Rad etish: sabab majburiy (soʻrov egasi botda koʻradi). */
export function RejectLinkSheet(p: {
  req: GuardianLinkRequest;
  saving: boolean;
  notice?: ReactNode;
  onClose: () => void;
  onSave: (reason: string) => void;
}) {
  useSheetBack(p.onClose);
  const [reason, setReason] = useState('');
  return (
    <BottomSheet cards label={l.rejectSheet} onClose={p.onClose}>
      <header className="flex items-center gap-3 px-1">
        <Avatar name={p.req.fullName} />
        <span className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold break-words text-text">{linkName(p.req)}</h2>
          <span className="text-sm text-text-muted">{l.rejectSheet}</span>
        </span>
      </header>
      {p.notice}
      <TextArea
        label={l.rejectTitle}
        rows={3}
        value={reason}
        maxLength={500}
        onChange={(e) => setReason(e.target.value)}
      />
      <p className="px-1 text-sm text-text-muted">{l.rejectHint}</p>
      <button
        type="button"
        disabled={reason.trim().length < 2 || p.saving}
        onClick={() => p.onSave(reason.trim())}
        className="min-h-13 w-full shrink-0 rounded-2xl bg-danger text-base font-bold text-white disabled:opacity-40"
      >
        {l.reject}
      </button>
    </BottomSheet>
  );
}
