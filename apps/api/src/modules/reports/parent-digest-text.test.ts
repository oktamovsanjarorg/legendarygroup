import type { ParentDigestReport } from '@lg/contracts';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { commentLines, digestPdf, metrics, wrapText } from './parent-digest-pdf.js';
import { attendanceText, hasDigestContent, paymentText, testsText } from './parent-digest-text.js';

const NB = '\u00a0';
const pay = (debtAmount: string, overdueAmount: string, nextDueDate: string | null) =>
  paymentText({ status: 'pending', debtAmount, overdueAmount, nextDueDate });

const report = (p: Partial<ParentDigestReport> = {}): ParentDigestReport => ({
  studentId: '01900000-0000-7000-8000-000000000001',
  studentName: 'Aziza Karimova',
  periodType: 'monthly',
  periodFrom: '2026-12-01',
  periodTo: '2026-12-31',
  totalLessons: 0,
  attendedLessons: 0,
  attendanceRatePercent: null,
  averageGrade: null,
  activityGrade: null,
  comments: [],
  paymentStatus: null,
  testResults: [],
  ...p,
});
const test = (title: string) => ({ title, score: 18.5, maxScore: 30, percent: 62 });

describe('T-580: ota-ona hisoboti matni (FR-RPT-2, FR-RPT-3)', () => {
  it('BR-20: muddati kelmagan toʻlov — «Qarzdorlik» emas, summa va muddat', () => {
    expect(pay('600000', '0', '2027-01-15')).toBe(`⏳ 600${NB}000${NB}soʻm, 15.01.2027 gacha`);
    expect(pay('600000', '600000', null)).toBe(`⚠️ Qarzdorlik: 600${NB}000${NB}soʻm`);
    expect(pay('0', '0', null)).toBe('✅ Toʻlangan');
  });

  it('BR-20: ikkalasi bor — qarzga faqat muddati oʻtgani kiradi', () => {
    expect(pay('1200000', '600000', '2027-01-15')).toBe(
      `⚠️ Qarzdorlik: 600${NB}000${NB}soʻm. Navbatdagi toʻlov: 600${NB}000${NB}soʻm, 15.01.2027 gacha`,
    );
  });

  it('davomat — nechta darsdan nechtasi; testlar — hammasi, 5 tadan ortigʻi soni bilan', () => {
    const r = report({ totalLessons: 12, attendedLessons: 11, attendanceRatePercent: 91.7 });
    expect(attendanceText(r)).toBe('11/12 dars (91,7%)');
    expect(attendanceText(report())).toBeNull();
    expect(testsText(report())).toBeNull();
    expect(testsText(report({ testResults: [test('Algebra')] }))).toBe('Algebra — 18,5/30');
    const many = testsText(report({ testResults: ['A', 'B', 'C', 'D', 'E', 'F'].map(test) }));
    expect(many).toMatch(/^\n• A — 18,5\/30\n/);
    expect(many).toMatch(/• E — 18,5\/30\nva yana 1 ta$/);
  });

  it('oyda dars, baho, test yoʻq (yoki faqat 0 baho) — boʻsh hisobot', () => {
    expect(hasDigestContent(report())).toBe(false);
    expect(hasDigestContent(report({ averageGrade: 0 }))).toBe(false);
    expect(hasDigestContent(report({ totalLessons: 1 }))).toBe(true);
  });

  it('oylik PDF: toʻlov qatori yoʻq, faqat oxirgi izoh; haftalikda avvalgidek', () => {
    const paymentStatus = {
      status: 'pending' as const,
      debtAmount: '600000',
      overdueAmount: '0',
      nextDueDate: '2027-01-15',
    };
    const r = report({ paymentStatus, comments: ['oxirgisi', 'eskisi'] });
    const labels = (x: ParentDigestReport) => metrics(x).flatMap(([l, v]) => (v ? [l] : []));
    expect(labels(r)).not.toContain('Toʻlov holati:');
    expect(commentLines(r)).toEqual({ title: 'Ustoz izohi:', lines: ['oxirgisi'] });
    const weekly = { ...r, periodType: 'weekly' as const };
    expect(labels(weekly)).toContain('Toʻlov holati:');
    expect(commentLines(weekly).lines).toEqual(['- oxirgisi', '- eskisi']);
  });

  it('faqat izoh bor — bu ham maʼlumot; faqat toʻlov — emas', () => {
    expect(hasDigestContent(report({ comments: ['Yaxshi'] }))).toBe(true);
    const paid = {
      status: 'paid' as const,
      debtAmount: '0',
      overdueAmount: '0',
      nextDueDate: null,
    };
    expect(hasDigestContent(report({ paymentStatus: paid }))).toBe(false);
  });

  it('PDF: uzun izoh qatorga sigʻadi, koʻp boʻlsa yangi bet ochiladi', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const rows = wrapText(
      `${'soʻz '.repeat(80)}${'a'.repeat(300)}`.replaceAll('ʻ', "'"),
      font,
      10,
      495,
    );
    expect(rows.length).toBeGreaterThan(3);
    for (const row of rows) expect(font.widthOfTextAtSize(row, 10)).toBeLessThanOrEqual(495);
    const comments = Array.from({ length: 5 }, () => 'Mavzuni takrorlasin 👍 '.repeat(60));
    const weekly = report({ comments, periodType: 'weekly' });
    const pdf = await PDFDocument.load(await digestPdf(weekly));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
});
