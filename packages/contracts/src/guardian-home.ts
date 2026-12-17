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

export interface GuardianHome {
  studentId: string;
  attention: GuardianAttention[];
  lastTest: GuardianLastTest | null;
}
