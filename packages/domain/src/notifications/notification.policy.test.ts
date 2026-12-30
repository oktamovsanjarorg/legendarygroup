import { describe, expect, it } from 'vitest';
import { renderNotificationTemplate, telegramMessage } from './notification.policy.js';

describe('Notification Domain Policy (xabar matnlari)', () => {
  describe('renderNotificationTemplate', () => {
    it('BR-30: oʻtgan kun davomati — «bugun» emas, dars sanasi', () => {
      const p = { studentName: 'Ali', groupName: '9-A', date: '2026-12-20', past: true };
      const body = (type: 'attendance_absent' | 'attendance_late' | 'attendance_correction') =>
        renderNotificationTemplate(type, { ...p, minutes: 20 }).body;
      expect(body('attendance_absent')).toBe('Ali 20.12.2026 kuni 9-A darsiga kelmadi.');
      expect(body('attendance_late')).toBe(
        'Ali 20.12.2026 kuni 9-A darsiga 20 daqiqa kechikib keldi.',
      );
      expect(body('attendance_correction')).toBe(
        'Uzr, xatolik yuz bergan: Ali 20.12.2026 kuni 9-A darsiga kelgan.',
      );
    });

    it('BR-31: tuzatish — kechikkan boʻlsa necha daqiqa; dars tugagach ham toʻgʻri («qatnashmoqda» emas)', () => {
      const p = { studentName: 'Ali Valiyev', groupName: '9-A', when: 'bugun' };
      const fix = (x: object) =>
        renderNotificationTemplate('attendance_correction', { ...p, ...x });
      expect(fix({ lateMinutes: 20 })).toEqual({
        title: 'Davomat tuzatildi',
        body: 'Uzr, xatolik yuz bergan: Ali Valiyev bugun 9-A darsiga 20 daqiqa kechikib kelgan.',
      });
      const present = 'Uzr, xatolik yuz bergan: Ali Valiyev bugun 9-A darsiga kelgan.';
      expect(fix({}).body).toBe(present);
      // Daqiqasi nomaʼlum boʻlsa «0 daqiqa kechikib» deyilmaydi.
      expect(fix({ lateMinutes: null }).body).toBe(present);
    });

    it('BR-31: kechikdi — kuni aytiladi, «guruh» takrorlanmaydi, daqiqa oʻylab topilmaydi', () => {
      const p = { studentName: 'Ali', groupName: 'Kimyo (1-guruh)', when: 'bugun' };
      const body = (minutes: number | null) =>
        renderNotificationTemplate('attendance_late', { ...p, minutes }).body;
      expect(body(20)).toBe('Ali bugun Kimyo (1-guruh) darsiga 20 daqiqa kechikib keldi.');
      expect(body(null)).toBe('Ali bugun Kimyo (1-guruh) darsiga kechikib keldi.');
    });

    it('eski yozuv (`when`siz) — sana xom koʻrinishda chiqmaydi', () => {
      const p = { studentName: 'Ali', groupName: '9-A', date: '2026-12-17' };
      expect(renderNotificationTemplate('attendance_absent', p).body).toBe(
        'Ali bugun (17.12.2026) 9-A darsiga kelmadi.',
      );
    });

    it('kelmadi shablonini toʻgʻri formatlaydi', () => {
      const rendered = renderNotificationTemplate('attendance_absent', {
        studentName: 'Ali Valiyev',
        groupName: 'Ingliz tili B2',
        date: '2026-11-13',
      });

      expect(rendered.title).toBe('Davomat: Darsga kelmadi');
      expect(rendered.body).toContain('Ali Valiyev');
      expect(rendered.body).toContain('Ingliz tili B2');
    });

    it('BR-31a: ota-onadan va oʻquvchidan sababi soʻraladi; takrorda eslatib', () => {
      const base = { studentName: 'Ali Valiyev', groupName: '9-A matematika', when: 'bugun' };
      const body = (p: object) => renderNotificationTemplate('attendance_absent', { ...p }).body;
      expect(body({ ...base, ask: 'first' })).toBe(
        'Ali Valiyev bugun 9-A matematika darsiga kelmadi. Nega kelmadi?',
      );
      expect(body({ ...base, self: true, ask: 'first' })).toBe(
        'Siz bugun 9-A matematika darsiga kelmadingiz. Nega?',
      );
      expect(renderNotificationTemplate('attendance_absent', { ...base, self: true }).title).toBe(
        'Davomat: Darsga kelmadingiz',
      );
      expect(body({ ...base, when: 'kecha', ask: 'again' })).toBe(
        'Ali Valiyev kecha 9-A matematika darsiga kelmadi. Sababi hali aytilmagan. Nega kelmadi?',
      );
      // Telegram'siz ota-ona javob bera olmaydi — savolsiz.
      expect(body(base)).toBe('Ali Valiyev bugun 9-A matematika darsiga kelmadi.');
    });

    it('BR-31b: ustoz izohi — kim, qaysi dars va izoh matni', () => {
      const rendered = renderNotificationTemplate('grade_recorded', {
        studentName: 'Ali Valiyev',
        groupName: '9-A',
        when: 'kecha',
        comment: 'Mavzuni takrorlasin',
      });
      expect(rendered).toEqual({
        title: 'Ustoz izohi',
        body: 'Ali Valiyev, kecha 9-A darsi:\nMavzuni takrorlasin',
      });
    });

    it('BR-31: oʻquvchining oʻziga tuzatish — «siz» bilan', () => {
      const body = (p: object) =>
        renderNotificationTemplate('attendance_correction', {
          ...p,
          groupName: '9-A',
          when: 'kecha',
          self: true,
        }).body;
      expect(body({})).toContain('siz kecha 9-A darsiga kelgansiz');
      expect(body({ lateMinutes: 20 })).toContain(
        'siz kecha 9-A darsiga 20 daqiqa kechikib kelgansiz',
      );
    });

    it('kelmadi xabari ostida ustoz izohi (boʻsh izoh — qoʻshilmaydi)', () => {
      const base = { studentName: 'Ali', groupName: 'B2', date: '2026-12-15' };
      expect(
        renderNotificationTemplate('attendance_absent', { ...base, comment: ' Kasal ' }).body,
      ).toMatch(/\nUstoz izohi: Kasal$/);
      expect(
        renderNotificationTemplate('attendance_absent', { ...base, comment: '  ' }).body,
      ).not.toContain('Ustoz izohi');
    });

    it('toʻlov tasdiqlandi shablonini toʻgʻri formatlaydi', () => {
      const rendered = renderNotificationTemplate('billing_payment_confirmed', {
        studentName: 'Ali Valiyev',
        amount: '800 000',
      });

      expect(rendered.title).toBe('Toʻlov tasdiqlandi');
      expect(rendered.body).toContain('800 000 soʻm toʻlov muvaffaqiyatli qabul qilindi');
    });
  });
});

describe('Telegram matni: foydalanuvchi matni formatlashni buzmaydi (T-109)', () => {
  it('`_ * [` va `< & >` — xabar rad etilmaydi (HTML, escape)', () => {
    const msg = telegramMessage({ title: 'A_B <test>', body: 'a_b *c [d & https://t.me/x_bot' });
    expect(msg).toEqual({
      text: '<b>A_B &lt;test&gt;</b>\n\na_b *c [d &amp; https://t.me/x_bot',
      parse_mode: 'HTML',
    });
  });

  it('sarlavhasiz — faqat matn', () => {
    expect(telegramMessage({ title: '', body: 'x' }).text).toBe('x');
  });
});

describe('T-319 savol-javob haftalik/oylik xulosada (alohida xabar yoʻq)', () => {
  it("bor bo'lsa — «🗣 Savol-javob» qatori; yo'q bo'lsa — qator chiqmaydi", () => {
    const withOral = renderNotificationTemplate('weekly_parent_report', {
      studentName: 'Aziza',
      oral: '2/3 oʻtdi',
    });
    expect(withOral.body).toContain('🗣 Savol-javob: 2/3 oʻtdi');
    const monthly = renderNotificationTemplate('monthly_parent_report', { oral: '1/1 oʻtdi' });
    expect(monthly.body).toContain('🗣 Savol-javob: 1/1 oʻtdi');
    const none = renderNotificationTemplate('weekly_parent_report', { oral: '' });
    expect(none.body).not.toContain('Savol-javob');
  });

  it("T-546 (Q-42): ota-ona xulosasida oʻrin umuman yoʻq — payload'da berilgan boʻlsa ham", () => {
    for (const type of ['weekly_parent_report', 'monthly_parent_report'] as const) {
      const r = renderNotificationTemplate(type, {
        studentName: 'Aziza',
        attendance: '90%',
        rank: 2,
        totalStudents: 12,
      });
      expect(`${r.title} ${r.body}`).not.toMatch(/🏆|oʻrni|oʻrin|reyting|2\/12/iu);
    }
  });
});

describe('O-01 yanvar hisobi: qarz eslatmasi matni (BR-BILL, FR-RPT-4)', () => {
  it("«soʻm» ikki marta chiqmaydi (summa formatMoney'dan «600 000 soʻm» bilan keladi)", () => {
    const r = renderNotificationTemplate('billing_reminder', {
      studentName: 'Aziza',
      amount: '600\u00a0000\u00a0soʻm',
      dueDate: '15.01.2027',
    });
    expect(r.body).toBe(
      'Hurmatli ota-ona! Aziza boʻyicha toʻlanmagan summa: 600\u00a0000\u00a0soʻm, muddat: 15.01.2027.',
    );
    expect(r.body).not.toMatch(/soʻm\s+soʻm/);
  });
});

describe('FR-RPT-2/3: ota-ona xulosasida maʼnosiz 0 va boʻsh qator yoʻq', () => {
  const base = {
    studentName: 'Aziza',
    paymentStatus: '✅ Toʻlangan',
  };
  const weekly = (p: Record<string, unknown>) =>
    renderNotificationTemplate('weekly_parent_report', { ...base, ...p }).body;
  const monthly = (p: Record<string, unknown>) =>
    renderNotificationTemplate('monthly_parent_report', { ...base, ...p }).body;

  it.each([null, 0])('baho %s, dars va test yoʻq — qatorlar chiqmaydi', (grade) => {
    const empty = { averageGrade: grade, activityGrade: grade, oral: '', comments: '' };
    expect(weekly({ ...empty, attendedLessons: 0, totalLessons: 0 })).toBe(
      '💳 Toʻlov holati: ✅ Toʻlangan',
    );
    expect(monthly({ ...empty, attendance: null, testScore: null })).toBe('');
  });

  it('hammasi bor — hamma qator; 0 ta kelgan dars va 0 balli test — haqiqiy natija', () => {
    const full = { averageGrade: 50, activityGrade: 4.5 };
    expect(weekly({ ...full, attendedLessons: 0, totalLessons: 3, comments: 'Yaxshi' })).toBe(
      '📅 Davomat: 0/3 dars\n⭐️ Uy vazifasi (oʻrtacha): 50\n🙋 Faollik (oʻrtacha): 4,5\n💳 Toʻlov holati: ✅ Toʻlangan\n📝 Ustoz izohi: Yaxshi',
    );
    expect(monthly({ ...full, attendance: '0%', testScore: 'Algebra — 0/30' })).toBe(
      '📊 Davomat: 0%\n⭐️ Uy vazifasi (oʻrtacha): 50\n🙋 Faollik (oʻrtacha): 4,5\n📝 Test natijalari: Algebra — 0/30',
    );
  });

  it('T-580: havola matnda yoʻq (tugma ochadi), oylikda oy nomi, bir nechta test — roʻyxat', () => {
    const p = { miniAppUrl: 'https://t.me/x', month: 'Dekabr', attendance: '3/3 dars (100%)' };
    expect(weekly(p)).not.toContain('http');
    expect(monthly({ ...p, testScore: '\n• A — 1/2\n• B — 2/2' })).toBe(
      '📊 Davomat: 3/3 dars (100%)\n📝 Test natijalari:\n• A — 1/2\n• B — 2/2',
    );
    const { title } = renderNotificationTemplate('monthly_parent_report', { ...base, ...p });
    expect(title).toBe('Dekabr oyi hisoboti: Aziza');
  });

  it('aralash: uy vazifasi 0, faollik bor — faqat faollik', () => {
    const body = weekly({ averageGrade: 0, activityGrade: 5, totalLessons: 2, attendedLessons: 2 });
    expect(body).not.toContain('Uy vazifasi');
    expect(body).toContain('🙋 Faollik (oʻrtacha): 5');
  });
});
