import { z } from 'zod';

// ---------------- T-260: ota-ona «Asosiy» (MG-01, plan-2026-12 §B1) ----------------

export const GuardianHomeQuery = z.object({ studentId: z.string().uuid() }).strict();
export type GuardianHomeQuery = z.infer<typeof GuardianHomeQuery>;

/**
 * «Diqqat» kartasi bandlari (faqat borlari keladi, muhimlik tartibida). Har biri oʻz ekraniga olib boradi:
 * `debt` → MG-06 Toʻlash, `absent_today` → MG-10, `new_result` → MG-03, `center_reply` → MG-12.
 */
export type GuardianAttention =
  | { kind: 'debt'; amount: string; dueDate: string | null }
  | { kind: 'absent_today'; groupName: string }
  | { kind: 'new_result'; testId: string; title: string; percent: number }
  | { kind: 'center_reply'; at: string; text: string | null };

/** Oxirgi onlayn test: ball foizi va guruh oʻrtachasi (oʻrin yoʻq — Q-42). */
export interface GuardianLastTest {
  testId: string;
  title: string;
  date: string;
  percent: number;
  /** Shu testni topshirganlar oʻrtachasi (butun foiz); yolgʻiz topshirgan boʻlsa — null. */
  groupAverage: number | null;
}

/** T-535 «Test berildi»: hozir ochiq test va farzand ishlaganmi (kalit va savollar yoʻq). */
export interface GuardianAssignedTest {
  testId: string;
  title: string;
  questionCount: number;
  closesAt: string | null;
  status: 'not_started' | 'in_progress' | 'done';
}

export interface GuardianHome {
  studentId: string;
  attention: GuardianAttention[];
  lastTest: GuardianLastTest | null;
  /** Hozir ochiq testlar; eski server yubormaydi. */
  assignedTests?: GuardianAssignedTest[];
}

// ---------------- T-261: ota-ona test natijasi (MG-03, onlayn test) ----------------

/** Boʻlim natijasi (savollar soni boʻyicha). */
export interface GuardianTestSection {
  id: string;
  correct: number;
  wrong: number;
  blank: number;
  percent: number;
}

/** «Eng koʻp xato qilingan» savol: guruhda toʻgʻri javob ulushi va farzandning holati (kalit yoʻq). */
export interface GuardianHardQuestion {
  q: number;
  correctPct: number;
  state: 'correct' | 'wrong' | 'blank' | 'void';
}

/** MG-03: ball, toʻgʻri/xato/boʻsh, boʻlimlar, guruh oʻrtachasi; **oʻrin yoʻq** (Q-42). */
export interface GuardianTestResult {
  testId: string;
  title: string;
  date: string;
  /** Foiz (0..100, bir xona), ball millipoint — satr. */
  percent: number;
  rawMilli: string;
  maxMilli: string;
  scaled: number | null;
  grade: string | null;
  correct: number;
  wrong: number;
  blank: number;
  sections: GuardianTestSection[];
  groupAverage: number | null;
  /** Topshirganlar soni (oʻrtacha shulardan). */
  participants: number;
  /** Test yopilgach toʻldiriladi (ochiq testda savol raqamlari boshqalarga ishora boʻlmasin); aks holda — boʻsh. */
  hardest: GuardianHardQuestion[];
  closed: boolean;
}
