import { Inject, Injectable } from '@nestjs/common';
import {
  type ApprovalRequest,
  type ApprovalSubject,
  AttendanceEditPayloadSchema,
  DiscountPayloadSchema,
  RefundPayloadSchema,
  ReversalPayloadSchema,
} from '@lg/contracts';
import { formatDateToYmd } from '@lg/domain';
import { type PaymentSubject, PaymentSubjectService } from '../billing/index.js';
import { type LessonSubject, LessonSubjectService } from '../org/index.js';
import { type StudentSubject, StudentSubjectService } from '../students/index.js';

/** So'rov kimga va nimaga tegishli — payload'dagi ID'lardan. */
interface Refs {
  paymentId?: string;
  studentId?: string;
  enrollmentId?: string;
  lessonId?: string;
}

interface Found {
  payments: Map<string, PaymentSubject>;
  students: Map<string, StudentSubject>;
  enrollments: Map<string, StudentSubject>;
  lessons: Map<string, LessonSubject>;
}

function refsOf(r: ApprovalRequest): Refs {
  const schema = {
    reversal: ReversalPayloadSchema,
    refund: RefundPayloadSchema,
    discount: DiscountPayloadSchema,
    attendance_edit: AttendanceEditPayloadSchema,
  }[r.type];
  const parsed = schema.safeParse(r.payload);
  // DB'dagi JSON ishonchsiz: buzuq payload — tafsilotsiz qator, ro'yxat yiqilmaydi.
  return parsed.success ? (parsed.data as Refs) : {};
}

const ids = (refs: readonly Refs[], key: keyof Refs) => [
  ...new Set(refs.flatMap((x) => x[key] ?? [])),
];

function whoOf(ref: Refs, found: Found, payment?: PaymentSubject): StudentSubject | undefined {
  if (ref.enrollmentId) return found.enrollments.get(ref.enrollmentId);
  return found.students.get(payment?.studentId ?? ref.studentId ?? '');
}

/** To'lov — to'langan kun, davomat — dars kuni, qolganlari — so'ralgan kun. */
const dayOf = (r: ApprovalRequest, payment?: PaymentSubject, lesson?: LessonSubject) => {
  if (payment) return formatDateToYmd(payment.paidAt);
  return lesson?.date ?? formatDateToYmd(new Date(r.createdAt));
};

function subjectOf(r: ApprovalRequest, ref: Refs, found: Found): ApprovalSubject {
  const payment = found.payments.get(ref.paymentId ?? '');
  const lesson = found.lessons.get(ref.lessonId ?? '');
  const who = whoOf(ref, found, payment) ?? { studentId: null, studentName: null, groupName: null };
  return {
    studentId: who.studentId,
    studentName: who.studentName,
    groupName: lesson?.groupName ?? payment?.groupName ?? who.groupName,
    amount: payment ? payment.amount.toString() : null,
    date: dayOf(r, payment, lesson),
    method: payment?.method ?? null,
  };
}

/**
 * Direktor ko'r-ko'rona tasdiqlamasligi uchun har so'rovga o'quvchi, guruh, summa va kun qo'shiladi.
 * Faqat ko'rsatish uchun — bajariladigan amal baribir payload'dan olinadi.
 */
@Injectable()
export class ApprovalSubjects {
  constructor(
    @Inject(StudentSubjectService) private readonly students: StudentSubjectService,
    @Inject(PaymentSubjectService) private readonly payments: PaymentSubjectService,
    @Inject(LessonSubjectService) private readonly lessons: LessonSubjectService,
  ) {}

  async attach(list: readonly ApprovalRequest[]): Promise<ApprovalRequest[]> {
    const refs = list.map(refsOf);
    const payments = await this.payments.byId(ids(refs, 'paymentId'));
    const studentIds = [
      ...ids(refs, 'studentId'),
      ...[...payments.values()].map((p) => p.studentId),
    ];
    const [students, enrollments, lessons] = await Promise.all([
      this.students.byStudent([...new Set(studentIds)]),
      this.students.byEnrollment(ids(refs, 'enrollmentId')),
      this.lessons.byId(ids(refs, 'lessonId')),
    ]);
    const found = { payments, students, enrollments, lessons };
    return list.map((r, i) => ({ ...r, subject: subjectOf(r, refs[i] ?? {}, found) }));
  }

  async one(r: ApprovalRequest): Promise<ApprovalRequest> {
    const [full] = await this.attach([r]);
    return full ?? r;
  }
}
