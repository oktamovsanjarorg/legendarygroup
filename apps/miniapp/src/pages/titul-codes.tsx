import type { StudentTeacherCode } from '@lg/contracts';
import { useState } from 'react';
import {
  parseTitulCode,
  useSetStudentCode,
  useStudentCodes,
  useTitulCode,
} from '../data/titul-code.js';
import { TitulCodes, TitulCodeSheet } from '../screens/staff/titul-codes.js';
import { useOnline } from '../use-online.js';
import { ErrorNotice } from './notice.js';

function EditSheet(p: { studentId: string; item: StudentTeacherCode; onClose: () => void }) {
  const online = useOnline();
  const titul = useTitulCode(p.item.groups[0]?.id ?? '', p.studentId);
  const save = useSetStudentCode(p.studentId);
  if (!titul.view) return null;
  const code = parseTitulCode(titul.view.text);
  return (
    <TitulCodeSheet
      view={titul.view}
      disabled={!online || titul.blocked || !code || save.isPending}
      error={<ErrorNotice error={save.error} />}
      onSave={() =>
        code && save.mutate({ teacherId: p.item.teacherId, code }, { onSuccess: p.onClose })
      }
      onClose={p.onClose}
    />
  );
}

/** Oʻquvchi kartasidagi titul kodi (T-554): koʻrish hammaga, oʻzgartirish `student.manage`da. */
export function StudentTitulCodes(p: { id: string; canEdit: boolean }) {
  const codes = useStudentCodes(p.id);
  const [edit, setEdit] = useState<StudentTeacherCode | null>(null);
  return (
    <>
      <TitulCodes
        items={codes.data?.items ?? []}
        onEdit={p.canEdit ? (item) => setEdit(item) : undefined}
      />
      {edit && <EditSheet studentId={p.id} item={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
