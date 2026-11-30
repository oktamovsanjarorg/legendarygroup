import {
  GRADED_KINDS,
  type GradedKind,
  type GradeItemInput,
  type LessonCommentItemInput,
  type LessonGradesResponse,
  type TeacherCommentVisibility,
} from '@lg/contracts';

const isKind = (k: string): k is GradedKind => (GRADED_KINDS as readonly string[]).includes(k);

/** `studentId:kind` → baho. */
export type GradeValues = Readonly<Record<string, number>>;

export const gradeKey = (studentId: string, kind: GradedKind) => `${studentId}:${kind}`;

/** Shu darsda yozilgan izoh (FR-GRD-2). */
export interface LessonComment {
  id: string;
  text: string;
  visibility: TeacherCommentVisibility;
}

export interface LessonGrades {
  scale: LessonGradesResponse['scale'];
  kinds: readonly GradedKind[];
  saved: GradeValues;
  /** O'quvchi → shu darsdagi izohlari (eskisi avval). */
  comments?: Readonly<Record<string, readonly LessonComment[]>>;
  date: string;
}

/** Yozilayotgan izoh; bo'sh matn — yuborilmaydi. */
export interface CommentDraft {
  text: string;
  visibility: TeacherCommentVisibility;
}
export type CommentDrafts = Readonly<Record<string, CommentDraft>>;

export const draftComments = (d: CommentDrafts): LessonCommentItemInput[] =>
  Object.entries(d)
    .filter(([, c]) => c.text.trim() !== '')
    .map(([studentId, c]) => ({ studentId, text: c.text.trim(), visibility: c.visibility }));

function commentsByStudent(r: LessonGradesResponse): Record<string, LessonComment[]> {
  const out: Record<string, LessonComment[]> = {};
  for (const c of [...r.comments].reverse())
    (out[c.studentId] ??= []).push({ id: c.id, text: c.text, visibility: c.visibility });
  return out;
}

export function lessonGrades(r: LessonGradesResponse): LessonGrades {
  return {
    scale: r.scale,
    kinds: r.allowedKinds.filter(isKind),
    saved: Object.fromEntries(r.grades.map((g) => [gradeKey(g.studentId, g.kind), g.value])),
    comments: commentsByStudent(r),
    date: r.date,
  };
}

/** Faqat o'zgargan baholar yuboriladi (saqlanganlari qayta yozilmaydi). */
export function changedGrades(saved: GradeValues, next: GradeValues): GradeItemInput[] {
  return Object.entries(next)
    .filter(([k, v]) => saved[k] !== v)
    .map(([k, value]) => {
      const [studentId = '', kind] = k.split(':') as [string, GradedKind];
      return { studentId, kind, value };
    });
}
