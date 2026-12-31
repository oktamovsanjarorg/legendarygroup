import type { AuditLogItem, AuditSubject } from '@lg/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { type PaymentSubject, PaymentSubjectService } from '../billing/index.js';
import { type LessonSubject, LessonSubjectService } from '../org/index.js';
import { type StudentSubject, StudentSubjectService } from '../students/index.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Refs {
  student?: string;
  enrollment?: string;
  payment?: string;
  lesson?: string;
}

interface Found {
  students: Map<string, StudentSubject>;
  enrollments: Map<string, StudentSubject>;
  payments: Map<string, PaymentSubject>;
  lessons: Map<string, LessonSubject>;
}

const KINDS = ['student', 'enrollment', 'payment', 'lesson'] as const;

/** Yozuvning oʻzidagi yoki oʻzgarishdagi ID. Boshqa turdagi `entityId` (masalan, oy) olinmaydi. */
function refsOf(x: AuditLogItem): Refs {
  const own = KINDS.find((k) => k === x.entity);
  if (own && x.entityId && UUID.test(x.entityId)) return { [own]: x.entityId };
  const after = x.diff?.find((d) => d.field === 'studentId')?.after;
  return typeof after === 'string' && UUID.test(after) ? { student: after } : {};
}

const ids = (refs: readonly Refs[], key: keyof Refs) => [
  ...new Set(refs.flatMap((x) => x[key] ?? [])),
];

const person = (s: StudentSubject | undefined): AuditSubject | undefined =>
  s && { studentId: s.studentId, name: s.studentName, detail: s.groupName };

function subjectOf(ref: Refs, found: Found): AuditSubject | undefined {
  if (ref.enrollment) return person(found.enrollments.get(ref.enrollment));
  if (ref.lesson) {
    const l = found.lessons.get(ref.lesson);
    return l && { studentId: null, name: l.groupName, detail: l.date };
  }
  const paid = found.payments.get(ref.payment ?? '')?.studentId;
  return person(found.students.get(ref.student ?? paid ?? ''));
}

/** «Kim nima qildi»: har yozuvga kimga tegishli ekani qoʻshiladi (faqat koʻrsatish uchun). */
@Injectable()
export class AuditSubjects {
  constructor(
    @Inject(StudentSubjectService) private readonly students: StudentSubjectService,
    @Inject(PaymentSubjectService) private readonly payments: PaymentSubjectService,
    @Inject(LessonSubjectService) private readonly lessons: LessonSubjectService,
  ) {}

  async attach(list: readonly AuditLogItem[]): Promise<AuditLogItem[]> {
    const refs = list.map(refsOf);
    const payments = await this.payments.byId(ids(refs, 'payment'));
    const paid = [...payments.values()].map((p) => p.studentId);
    const [students, enrollments, lessons] = await Promise.all([
      this.students.byStudent([...new Set([...ids(refs, 'student'), ...paid])]),
      this.students.byEnrollment(ids(refs, 'enrollment')),
      this.lessons.byId(ids(refs, 'lesson')),
    ]);
    const found = { students, enrollments, payments, lessons };
    return list.map((x) => {
      const subject = subjectOf(refsOf(x), found);
      return subject ? { ...x, subject } : x;
    });
  }
}
