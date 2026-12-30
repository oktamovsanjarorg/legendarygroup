import type { BotExcelReply } from '@lg/contracts';
import { closeDb, notifications, students, teacherStudentCodes, tests, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_ENV } from '../../test/env.js';
import { type Rows, scannerRows, xlsx } from '../../test/score-files.js';
import { createTestsWorld, dayAt, type TestsWorld } from '../../test/tests-fixture.js';
import { TelegramFilesService } from '../telegram/index.js';

let w: TestsWorld;
const TG = { teacher: 880001, student: 880002, nobody: 880003 };
const NAMES = Array.from({ length: 6 }, (_, i) => `Sinovjon ${'ABDEFG'[i]}liyev`);
let file: Buffer | null;

beforeAll(async () => {
  w = await createTestsWorld();
  const kids = [];
  for (const n of NAMES) kids.push(await w.student(n, [w.g1]));
  const gone = await w.student('Ketgan Kamola', [w.g1]);
  await w.db.update(students).set({ archivedAt: new Date() }).where(eq(students.id, gone.id));
  await w.student('Boshqa Bekzod', [w.g2]);
  for (const [i, k] of kids.entries())
    await w.db
      .update(teacherStudentCodes)
      .set({ code: 401 + i })
      .where(eq(teacherStudentCodes.studentId, k.id));
  const link = (id: string, tg: number) =>
    w.db
      .update(users)
      .set({ telegramId: BigInt(tg) })
      .where(eq(users.id, id));
  await link(w.teacher.id, TG.teacher);
  await link(kids[0]?.userId ?? '', TG.student);
  vi.spyOn(w.t.app.get(TelegramFilesService), 'download').mockImplementation(async () => file);
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});
beforeEach(async () => {
  await w.db.delete(tests);
});

const internal = async (
  path: string,
  payload: object,
  token: string = TEST_ENV.INTERNAL_API_TOKEN,
) =>
  w.t.app.inject({
    method: 'POST',
    url: `/internal/test-excel/${path}`,
    payload,
    headers: { 'x-internal-token': token },
  });
const send = async (rows: Rows | null, o: { from?: number; name?: string; size?: number } = {}) => {
  file = rows && (await xlsx({ Reports: rows }));
  const res = await internal('file', {
    telegramId: String(o.from ?? TG.teacher),
    fileId: 'x',
    fileName: o.name ?? 'natija.xlsx',
    fileSize: o.size ?? 1000,
  });
  expect(res.statusCode, res.body).toBe(200);
  return res.json<BotExcelReply>();
};
/** Tugma bosildi (`xl:<amal>:<id>[:<arg>]`) yoki soʻralgan matn yozildi. */
const press = async (data: string, text?: string, from = TG.teacher) => {
  const [, action, importId, arg] = data.split(':');
  const body = { telegramId: String(from), importId, action, arg, text };
  const res = await internal('action', body);
  expect(res.statusCode, res.body).toBe(200);
  return res.json<BotExcelReply>();
};
const button = (r: BotExcelReply, start: string) =>
  r.buttons.flat().find((b) => b.data?.startsWith(`xl:${start}`))?.data ?? '';

const scan = (exam = '21-dekabr') =>
  scannerRows(exam, [
    ...NAMES.map((name, i) => ({
      roll: String(401 + i),
      name,
      set: 'ABCD'[i % 4] as 'A',
      marks: Array.from({ length: 30 }, (_, q) =>
        q < 25 - i * 3 ? ('+' as const) : ('-' as const),
      ),
    })),
    ...['Ketgan Kamola', 'Boshqa Bekzod', 'Noma <b>Lumov'].map((name, i) => ({
      roll: String(901 + i),
      name,
      set: 'A' as const,
      marks: Array.from({ length: 30 }, () => '+' as const),
    })),
  ]);

describe('T-584 bot: Excel fayl', () => {
  it('fayl → bitta xabar → «Saqlash» → jadval, Rasch va fayllar; ota-onaga hech narsa', async () => {
    const r = await send(scan());
    expect(r.status).toBe('reply');
    const [text = ''] = r.texts;
    expect(text).toContain('📊 <b>Kimyo 1</b> · 6 oʻquvchi topildi');
    expect(text).toContain('21-dekabr, 21.12.');
    expect(text).toContain('⚠️ 1 kishi aniqlanmadi: Noma &lt;b&gt;Lumov');
    expect(text).toContain('👥 Boshqa guruhda 1 kishi: Boshqa Bekzod');
    expect(text).toContain('🗄 Arxivda 1 kishi: Ketgan Kamola');
    expect(r.buttons.flat().every((b) => Buffer.byteLength(b.data ?? '') <= 64)).toBe(true);
    expect(r.buttons.flat().find((b) => b.url)?.url).toMatch(/startapp=imp_[0-9a-f-]{36}$/);
    expect(await w.db.select().from(tests)).toEqual([]);

    const saved = await press(button(r, 'save'));
    const all = saved.texts.join('\n');
    expect(all).toContain('✅ Saqlandi');
    expect(all).toMatch(/1\. Sinovjon Aliyev: 25\/30, 83%, <b>[\d,]+<\/b> \(/);
    expect(all).toContain('📌 Eng qiyin savollar: ');
    expect(all).toContain('kamida 30 kishi kerak');
    expect(all).toContain('2 kishining natijasi tasdiq kutyapti');
    const told = await w.db.select().from(notifications);
    // Faqat xodimning oʻziga — PDF/Excel kartochkasi
    expect(told.map((n) => [n.userId, n.type])).toEqual([[w.teacher.id, 'report_file']]);
    // Ikkinchi bosish yangi test ochmaydi
    expect((await press(button(r, 'save'))).texts.join()).toContain('✅ Saqlandi');
    expect(await w.db.select().from(tests)).toHaveLength(1);
    expect((await send(scan())).texts[0]).toContain('Yangi test ochilmadi');
  });

  it('umumiy ball: Rasch yoʻqligi sababi bilan; sana va eng yuqori ball matn bilan oʻzgaradi', async () => {
    const r = await send([['F.I.Sh', 'Ball'], ...NAMES.map((n, i) => [n, 40 + i])]);
    expect(r.texts[0]).toContain('Eng yuqori ball faylda yoʻq, 100 deb olindi');
    const ask = await press(button(r, 'ask'));
    expect(ask.ask?.field).toBe('date');
    const text = (field: string) => `xl:text:${ask.ask?.importId}:${field}`;
    expect((await press(text('date'), 'ertaga')).ask?.field).toBe('date');
    const [y, m, d] = dayAt(-2).split('-');
    expect((await press(text('date'), `${d}.${m}.${y}`)).texts[0]).toContain(`${d}.${m}.${y}`);
    expect((await press(text('max'), '50')).texts[0]).toContain('eng yuqori: 90%');
    const saved = await press(button(r, 'save'));
    expect(saved.texts.join()).toContain('faylda har savolning natijasi yoʻq');
  });

  it('kalit yoʻq: soʻraladi, notoʻgʻri boʻlsa qayta; ikki guruh teng — tugma bilan', async () => {
    const r = await send([
      ['F.I.Sh', 1, 2, 3, 4, 5],
      [NAMES[0] ?? '', ...'abcda'],
      ['Boshqa Bekzod', ...'abcdd'],
    ]);
    expect(r.texts[0]).toContain('qaysi guruhning natijasi?');
    const key = await press(button(r, 'group').replace(/\d$/, 'all'));
    expect(key.ask?.field).toBe('key');
    const text = `xl:text:${key.ask?.importId}:key`;
    const wrong = await press(text, 'abc');
    expect(wrong.texts[0]).toContain('5 ta javob kerak');
    expect(wrong.ask?.field).toBe('key');
    const ready = await press(text, 'abcda');
    expect(ready.texts[0]).toContain('2 oʻquvchi topildi');
    expect(ready.texts[0]).toContain('Oʻrtacha: 90%, eng yuqori: 100%');
  });

  it('yaroqsiz fayllar — qisqa sababi bilan', async () => {
    const sized = { size: 6 * 1024 * 1024 };
    expect((await send([], sized)).texts[0]).toContain('5 MB');
    expect((await send([], { name: 'a.xls' })).texts[0]).toContain('eski Excel');
    expect((await send([], { name: 'a.csv' })).texts[0]).toContain('.xlsx');
    expect((await send(null)).texts[0]).toContain('yuklab olib boʻlmadi');
    file = Buffer.from('excel emas');
    const body = { telegramId: String(TG.teacher), fileId: 'x', fileName: 'a.xlsx', fileSize: 9 };
    const broken = (await internal('file', body)).json<BotExcelReply>();
    expect(broken.texts[0]).toContain('oʻqib boʻlmadi');
    expect(
      (
        await send([
          ['Tovar', 'Narx'],
          ['Qalam', 5],
        ])
      ).texts[0],
    ).toContain('topilmadi');
  });

  it('bekor qilingan fayl yopiladi', async () => {
    const r = await send(scan('Bekor'));
    expect((await press(button(r, 'cancel'))).texts[0]).toContain('hech narsa saqlanmadi');
    expect((await press(button(r, 'save'))).texts[0]).toContain('yopilgan');
    expect(await w.db.select().from(tests)).toEqual([]);
  });

  it('ruxsat: oʻquvchi va notanish odamga — skip; boshqa xodimning fayli ochilmaydi; token shart', async () => {
    expect((await send(scan(), { from: TG.student })).status).toBe('skip');
    expect((await send(scan(), { from: TG.nobody })).status).toBe('skip');
    const r = await send(scan('Meniki'));
    expect((await press(button(r, 'save'), undefined, TG.student)).texts[0]).toContain('yopilgan');
    expect(await w.db.select().from(tests)).toEqual([]);
    expect((await internal('action', {}, 'xato')).statusCode).toBe(401);
  });
});
