import type { PaymentDetail, PublicReceipt, RoleCode, StudentLedgerSummary } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  idempotencyKeys,
  payments,
  receipts,
  seed,
} from '@lg/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let studentId: string;
let receiptNumber: string;

type Method = 'GET' | 'POST' | 'PATCH';
const call = (method: Method, url: string, role?: RoleCode, payload?: Record<string, unknown>) => {
  const headers: Record<string, string> = {};
  if (role) {
    headers['authorization'] = `Bearer ${tokens.get(role)!}`;
  }
  // Kalit — faqat sarlavhada (body'dagi maydon API'da yo'q).
  const { idempotencyKey, ...body } = payload ?? {};
  if (typeof idempotencyKey === 'string') headers['idempotency-key'] = idempotencyKey;
  return t.app.inject({
    method,
    url: `/api/${url}`,
    payload: payload ? body : undefined,
    headers,
  });
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);

  const courseRes = await call('POST', 'courses', 'admin', {
    name: 'Mental Arithmetic',
    defaultMonthlyPrice: '400000',
    lessonDurationMin: 60,
  });
  const courseId = courseRes.json<{ id: string }>().id;

  const groupRes = await call('POST', 'groups', 'admin', {
    courseId,
    name: 'MA-01',
    maxStudents: 10,
    startDate: '2026-10-01',
    monthlyPrice: '400000',
  });
  const groupId = groupRes.json<{ id: string }>().id;

  const studentRes = await call('POST', 'students', 'admin', {
    fullName: 'Shaxzod Aliyev',
    phone: '+998909876543',
  });
  studentId = studentRes.json<{ id: string }>().id;

  await call('POST', 'enrollments', 'admin', {
    studentId,
    groupId,
    startDate: '2026-10-01',
  });

  // Ikki oylik invoice generatsiyasi (2026-10 va 2026-11)
  await call('POST', 'billing/invoices/generate', 'director', { period: '2026-10' });
  await call('POST', 'billing/invoices/generate', 'director', { period: '2026-11' });
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('Payments API (T-204, FR-PAY-2, 6, BR-11, 12, 19)', () => {
  describe('Ruxsatlar va cheklovlar', () => {
    it('BR-54: «Toʻlov qabul qilindi» oʻchirilgan — toʻlov yoziladi, ota-onaga xabar bormaydi', async () => {
      const set = (billing_payment_confirmed: boolean) =>
        call('PATCH', 'settings', 'director', {
          notices: { guardian: { billing_payment_confirmed } },
        });
      const st = await call('POST', 'students', 'admin', {
        fullName: 'Xabarsiz Oʻquvchi',
        phone: '+998901112244',
      });
      expect((await set(false)).statusCode).toBe(200);
      const res = await call('POST', 'billing/payments', 'admin', {
        studentId: st.json<{ id: string }>().id,
        amount: '100000',
        method: 'cash',
        idempotencyKey: 'idem_test_key_br54',
      });
      expect(res.statusCode).toBe(201);
      expect(res.json<PaymentDetail>().receiptNumber).toBeTruthy();
      expect(res.json<PaymentDetail>().guardiansNotified).toBeUndefined();
      expect((await set(true)).statusCode).toBe(200);
    });

    it('BR-11 & Idempotency: Idempotency-Key majburiy (yoʻq boʻlsa 400), takroriy soʻrovda oʻsha toʻlov qaytadi', async () => {
      const sepStudent = await call('POST', 'students', 'admin', {
        fullName: 'Idempotency Oʻquvchi',
        phone: '+998901112233',
      });
      const sepStudentId = sepStudent.json<{ id: string }>().id;

      // 1) Idempotency-Key siz so'rov yuborilsa -> 400
      const missingKeyRes = await call('POST', 'billing/payments', 'admin', {
        studentId: sepStudentId,
        amount: '100000',
        method: 'cash',
      });
      expect(missingKeyRes.statusCode).toBe(400);

      // 2) Idempotency-Key bilan so'rov -> 201 va payments.idempotency_key to'ldiriladi
      const idemKey = 'idem_test_key_001';
      const firstRes = await call('POST', 'billing/payments', 'admin', {
        studentId: sepStudentId,
        amount: '100000',
        method: 'cash',
        idempotencyKey: idemKey,
      });
      expect(firstRes.statusCode).toBe(201);
      const firstData = firstRes.json<PaymentDetail>();
      expect(firstData.id).toBeDefined();
      expect(firstData.guardiansNotified).toBe(0);

      const [dbPmt] = await db.select().from(payments).where(eq(payments.id, firstData.id));
      expect(dbPmt?.idempotencyKey).toBe(idemKey);

      // 3) Aynan shu Idempotency-Key bilan takroriy so'rov -> o'sha to'lov qaytadi, takror yaratilmaydi
      const repeatRes = await call('POST', 'billing/payments', 'admin', {
        studentId: sepStudentId,
        amount: '100000',
        method: 'cash',
        idempotencyKey: idemKey,
      });
      expect([200, 201]).toContain(repeatRes.statusCode);
      const repeatData = repeatRes.json<PaymentDetail>();
      expect(repeatData.id).toBe(firstData.id);
      expect(repeatData.receiptNumber).toBe(firstData.receiptNumber);

      const allWithKey = await db
        .select()
        .from(payments)
        .where(eq(payments.idempotencyKey, idemKey));
      expect(allWithKey.length).toBe(1);
    });

    it('BR-11: shu kalit boshqa kun bilan — eski toʻlov jim qaytmaydi (409)', async () => {
      const own = (await call('POST', 'students', 'admin', { fullName: 'Kunli Oʻquvchi' })).json<{
        id: string;
      }>().id;
      const body = {
        studentId: own,
        amount: '100000',
        method: 'cash',
        idempotencyKey: 'idem_test_key_day_1',
        paidAt: '2026-10-05T12:00:00+05:00',
      };
      const first = await call('POST', 'billing/payments', 'admin', body);
      expect(first.statusCode).toBe(201);
      const same = await call('POST', 'billing/payments', 'admin', body);
      expect(same.json<PaymentDetail>().id).toBe(first.json<PaymentDetail>().id);
      // Saqlangan javob oʻchgan (24 soat yoki javob yozilmay qolgan) — toʻlovning oʻz kaliti toʻsadi
      await db.delete(idempotencyKeys).where(eq(idempotencyKeys.key, body.idempotencyKey));
      const other = await call('POST', 'billing/payments', 'admin', {
        ...body,
        paidAt: '2026-10-04T12:00:00+05:00',
      });
      expect(other.statusCode).toBe(409);
      expect(other.json<{ code: string }>().code).toBe('IDEMPOTENCY_CONFLICT');
    });

    it('BR-11: shu kalit boshqa foydalanuvchi/boshqa oʻquvchi bilan — eski toʻlov qaytmaydi (409)', async () => {
      const other = (
        await call('POST', 'students', 'admin', { fullName: 'Boshqa Oʻquvchi' })
      ).json<{ id: string }>().id;
      const res = await call('POST', 'billing/payments', 'director', {
        studentId: other,
        amount: '999000',
        method: 'cash',
        idempotencyKey: 'idem_test_key_001',
      });
      expect(res.statusCode).toBe(409);
      expect(res.json<{ code: string }>().code).toBe('IDEMPOTENCY_CONFLICT');
    });

    it("tokensiz so'rov 401 UNAUTHORIZED qaytaradi", async () => {
      const res = await call('POST', 'billing/payments', undefined, {
        studentId,
        amount: '200000',
        method: 'cash',
      });
      expect(res.statusCode).toBe(401);
    });

    it("teacher to'lov kirita olmaydi (403 FORBIDDEN)", async () => {
      const res = await call('POST', 'billing/payments', 'teacher', {
        studentId,
        amount: '200000',
        method: 'cash',
      });
      expect(res.statusCode).toBe(403);
    });
  });

  describe("To'lov kiritish va FIFO taqsimlash (BR-12)", () => {
    it("qisman to'lov avval eski invoice qatoriga taqsimlanadi", async () => {
      // 2026-10 oyi 400_000 so'm, 2026-11 oyi 400_000 so'm. 300_000 to'laymiz.
      const res = await call('POST', 'billing/payments', 'admin', {
        studentId,
        amount: '300000',
        method: 'cash',
        idempotencyKey: 'idem_fifo_part1',
      });

      expect(res.statusCode).toBe(201);
      const json = res.json<PaymentDetail>();
      expect(json.amount).toBe('300000');
      expect(json.method).toBe('cash');
      expect(json.receiptNumber).toMatch(/^LG-\d{4}-\d{6}$/);
      expect(json.allocations.length).toBe(1);
      expect(json.allocations[0]?.amount).toBe('300000');
      expect(json.advance).toBe('0');
      receiptNumber = json.receiptNumber!;
    });

    it("ikkinchi to'lov qolgan qarzni yopadi va ortig'i avansga o'tadi (BR-12)", async () => {
      // Qolgan qarz: 2026-10 dan 100_000, 2026-11 dan 400_000. Jami 500_000 qarz.
      // Biz 700_000 to'laymiz: 500_000 taqsimlanadi, 200_000 avans bo'ladi.
      const res = await call('POST', 'billing/payments', 'admin', {
        studentId,
        amount: '700000',
        method: 'card',
        idempotencyKey: 'idem_fifo_part2',
      });

      expect(res.statusCode).toBe(201);
      const json = res.json<PaymentDetail>();
      expect(json.amount).toBe('700000');
      expect(json.method).toBe('card');
      expect(json.allocations.length).toBe(2);
      expect(json.advance).toBe('200000');

      // Balansni tekshiramiz: endi qarz 0, avans 200_000 so'm
      const summaryRes = await call('GET', `billing/ledger/${studentId}/summary`, 'admin');
      const summary = summaryRes.json<StudentLedgerSummary>();
      expect(summary.totalDebt).toBe('0');
      expect(summary.totalAdvance).toBe('200000');
      expect(summary.balance).toBe('200000'); // musbat = ota-ona avansi
    });
  });

  describe('Chek raqami (BR-19) va ommaviy tekshirish sahifasi', () => {
    it("GET /api/billing/receipts/:number chek ma'lumotlarini qaytaradi (xodim, 200)", async () => {
      const res = await call('GET', `billing/receipts/${receiptNumber}`, 'admin');
      expect(res.statusCode).toBe(200);
      const receipt = res.json<PublicReceipt>();
      expect(receipt.number).toBe(receiptNumber);
      expect(receipt.amount).toBe('300000');
      expect(receipt.method).toBe('cash');
      expect(receipt.isCancelled).toBe(false);
      expect(receipt.cancelReason).toBeNull();
    });

    it("mavjud bo'lmagan chek 404 NOT_FOUND qaytaradi", async () => {
      const res = await call('GET', 'billing/receipts/LG-2099-999999', 'admin');
      expect(res.statusCode).toBe(404);
    });
  });

  describe('DB triggers: payments va receipts faqat INSERT (immutability)', () => {
    it('payments qatorini UPDATE qilish taqiqlanadi', async () => {
      const [p] = await db.select().from(payments).limit(1);
      expect(p).toBeDefined();

      await expect(
        db.execute(sql`UPDATE payments SET amount = 1 WHERE id = ${p!.id}`),
      ).rejects.toThrow();
    });

    it('receipts qatorini DELETE qilish taqiqlanadi', async () => {
      const [r] = await db.select().from(receipts).limit(1);
      expect(r).toBeDefined();

      await expect(db.execute(sql`DELETE FROM receipts WHERE id = ${r!.id}`)).rejects.toThrow();
    });
  });
});
