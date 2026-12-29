import type { AssistantPrefill } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import { ActionSheet } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useAssistantDraft } from '../data/assistant.js';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { useFirstMonth } from '../data/first-month.js';
import {
  emptyNewStudent,
  newStudentRequest,
  useCreateStudent,
  useOpenGroups,
} from '../data/staff-new.js';
import { useTitulCode } from '../data/titul-code.js';
import { NewStudentView } from '../screens/staff/new-student.js';
import { DraftNotice, ErrorNotice } from './notice.js';
import { useExistingStudents } from '../data/student-match.js';
import { ExistingStudentNotice } from '../screens/staff/existing-student.js';

const c = t.staffNew;
/** Yordamchi qoralamasidan faqat yangi o'quvchi maydonlari (T-175). */
const draftFields = (d: AssistantPrefill | null) => {
  if (!d) return {};
  const { fullName, phone, guardianName, guardianPhone } = d;
  return Object.fromEntries(
    Object.entries({ fullName, phone, guardianName, guardianPhone }).filter(([, v]) => v),
  ) as Partial<Record<'fullName' | 'phone' | 'guardianName' | 'guardianPhone', string>>;
};
const isDuplicate = (e: unknown) => e instanceof ApiError && e.code === 'POSSIBLE_DUPLICATE';

/** 45-band: bazadagi xuddi shu oʻquvchi — «Guruhga qoʻshish» (ism qayta kiritilmaydi). */
function Existing({ fullName, phone }: { fullName: string; phone: string }) {
  const navigate = useNavigate();
  const existing = useExistingStudents(fullName, phone);
  return (
    <ExistingStudentNotice
      matches={existing.data ?? []}
      onAddToGroup={(id) => void navigate({ to: '/staff/student/$id/enroll', params: { id } })}
    />
  );
}

/**
 * MS-04a Yangi oʻquvchi (Q-97). Saqlangach: oldingi oydan kelgan bo'lsa — to'lov holati
 * (o'tgan oylar qarzi), aks holda kartochka.
 */
export function StaffNewPage() {
  const navigate = useNavigate();
  const today = useClock().today();
  const groups = useOpenGroups();
  const create = useCreateStudent();
  const draft = useAssistantDraft('newStudent');
  const [form, setForm] = useState(() => ({ ...emptyNewStudent(today), ...draftFields(draft) }));
  const month = useFirstMonth(form.groupId, form.startDate);
  const titul = useTitulCode(form.groupId);
  const extra = { firstMonthFull: month.firstMonthFull, teacherCode: titul.teacherCode };
  const save = (allowDuplicate: boolean) =>
    create.mutate(newStudentRequest(form, allowDuplicate, extra), {
      onSuccess: (s) =>
        void navigate({
          to:
            form.startDate.slice(0, 7) < today.slice(0, 7)
              ? '/staff/student/$id/setup'
              : '/staff/student/$id',
          params: { id: s.id },
          replace: true,
        }),
    });
  const duplicate = isDuplicate(create.error);
  return (
    <QueryView query={groups}>
      {(list) => (
        <>
          <DraftNotice on={!!draft} text={t.assistant.draftNote} />
          {!duplicate && <ErrorNotice error={create.error ?? month.error} />}
          <NewStudentView
            today={today}
            groups={list}
            form={form}
            saving={create.isPending || month.loading}
            onForm={setForm}
            onSave={() => save(false)}
            firstMonth={month.view}
            titul={titul}
            notice={<Existing fullName={form.fullName} phone={form.phone} />}
          />
          <ActionSheet
            open={duplicate}
            title={c.duplicate}
            cancelLabel={t.studentCard.cancel}
            onClose={() => create.reset()}
            actions={[{ label: c.addAnyway, onSelect: () => save(true) }]}
          />
        </>
      )}
    </QueryView>
  );
}
