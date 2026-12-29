# ADR 0013 — Oʻz onlayn test tizimimiz (utest integratsiyasi oʻrniga)

- **Holat:** Qabul qilingan · 2026-12-12 (egasi: «utest bilan integratsiya qilib oʻtirmasdan utestning test yaratish
  va baholash tizimlarini oʻzimizning dasturda ham amalga oshir»)
- **Rad etadi:** ADR 0010 loyihasi (utest bilan bogʻlash, PR #134/#135 — birlashtirilmagan, yopildi), T-197…T-199

## Kontekst

LG'da test — oflayn: ustoz ballni qoʻlda yoki Excel'dan kiritadi (`tests`, `test_results`, FR-GRD-3/4).
utest'da onlayn topshirish va avtomatik baholash bor, lekin integratsiya ikki tizim, ikki login, ikki maʼlumot
manbaini bildiradi. Markaz uchun test — natijalar, reyting va ota-ona hisobotining bir qismi.

## Qaror

1. Onlayn test — **mavjud `tests`ning turi** (`mode = 'online'`), alohida modul emas. Yakuniy ball `test_results`ga
   tushadi: reyting, «Natijalar», ota-ona xabari, hisobotlar oʻzgarishsiz ishlaydi.
2. Test = **fayl + kalit** (utest modeli). Kalit (`test_answer_keys`) klientga hech qachon ketmaydi.
3. Baholash — `packages/domain/tests` dagi **sof funksiya**, ball **millipoint** (`bigint`): normalizatsiya
   (kirill harflar, raqamlar, apostrof, vergul), `choice` / `any` / `numeric` / `text` / `void`, bloklar, shkalalar.
   utest `01-DOMEN-VA-BAHOLASH.md` §3–§5, §9 jadvali — test holatlari manbai (kod koʻchirilmaydi, spetsifikatsiya olinadi).
4. Urinish — `test_attempts`: server vaqti (`deadline_at`), avtosaqlash idempotent (`client_seq`), muddat oʻtsa
   sweeper topshiradi. Kalit oʻzgarsa — `key_version + 1`, worker qayta baholaydi.
5. UI — Mini App (Q-99): ustozda 3 qadam (test → fayl → kalit), oʻquvchida javoblar varagʻi + «Tez kiritish».

## Oqibatlar

- utest bilan maʼlumot almashinuvi yoʻq; `UTEST_*` env kerak emas.
- Ball endi kasr boʻlishi mumkin (DTM 3.1) — `test_results.score_milli` (expand), `score` butun qoladi.
- Rasch (≥ 15 topshiruvchi) — oxirgi bosqich (T-281); hisobi 2026-12-29 da almashdi (pastda).

## Qoʻshimcha (2026-12-26, T-535): test guruhga bogʻlanib qolmaydi

Egasi tasdiqlagan maket (2026-12-26): «Testlar» pastki menyuda; nom, fayl, javoblar bitta sahifada; bir nechta guruhga
yoki tanlangan oʻquvchilarga; yordamchi ustoz ham test beradi.

1. **`test_targets`** — test kimga berilgani: `group_id` yoki `student_id` (aynan bittasi, CHECK). `tests.group_id` boʻsh
   boʻlishi mumkin va faqat bitta guruhli testda toʻldiriladi (eski kod shuni oʻqiydi); eski kod yozgan testga maqsad
   qatorini `tests_mirror_group_target` trigger qoʻshadi. Ustun va triggerni olib tashlash — alohida contract relizda.
2. **Oʻquvchi testni bir marta oladi** — nechta guruhi orqali kelganidan qatʼi nazar; guruhga keyin qoʻshilgan ham ochiq
   testni koʻradi, arxivdagi koʻrmaydi. Aʼzolik urinish vaqtida tekshiriladi, yuborish vaqtida muzlatilmaydi.
3. **Kim boshqaradi:** maqsad guruhlardan biriga bugun biriktirilgan ustoz (asosiy yoki yordamchi) yoki guruhga berilmagan
   testning muallifi. Boshqaga — 404. Umumiy testda ustoz faqat oʻz guruhi oʻquvchilarini koʻradi; «Kimga»ni saqlaganda
   unga koʻrinmaydigan guruhlar oʻchmaydi.
4. **Xabar fayl va kalitsiz ketmaydi:** `PUT /tests/:id/online` nom, fayl, kalit va «kimga»ni bitta tranzaksiyada saqlab,
   keyin yuboradi (id — klientdan, idempotent). Savollar soni javoblardan sanaladi, chegara bitta: 200.
5. **Natija oʻzi eʼlon qilinadi:** test yopilib, ochiq urinish qolmagach daqiqalik cron `published` qiladi — «Natijalar»,
   reyting va ota-ona xabari shundan. Ustoz oldinroq ham yuborishi mumkin; keyin kelgan natijalar uchun — qayta yuborish.
6. **Alohida oʻquvchilarga berilgan test** guruh jurnali, oʻrtachasi va reytingiga kirmaydi — faqat oʻz natijasida.

## Qoʻshimcha (2026-12-29, T-541): Rasch hisobi — Ona tili loyihasidagi usul, fanga qarab

Egasi: hamma loyihada bitta usul boʻlsin, har fanning oʻz qoidasi hisobga olinsin. Qoida — BR-53.

1. **Nega almashdi.** 50 + 10Z har guruhning oʻz oʻrtachasini 50 ga tortadi: kuchsiz guruhda ham, kuchli guruhda ham 46+
   ulushi bir xil chiqadi. Yangi ball oʻquvchining oʻz javoblaridan; guruh faqat savol qiyinligini beradi.
2. **Umumiy va fanga xos qism ajratilgan.** `rasch.ts`, `rasch-scale.ts` — hamma fanga bitta; `rasch-subjects.ts` — savollar
   soni, kataklar, yozma qism, shkala. Hisob Ona tili kodi bilan bir xilligi `rasch.fixture.json` (toʻqima javoblar) bilan
   tekshiriladi.
3. **Fan qoidalari manbai:** agentlik tafsilotlari (2024–2025) — matematika, fizika, geografiya, tarix: 45 savol, 55 katak;
   ona tili: 45 savol, 49 katak + esse; kimyo, biologiya: 40 katak + yozma ish. Darajalar va 75 chegarasi —
   [VM 646-son qarori](https://lex.uz/docs/-5044726) va baholash mezoni. Rasmiy qoidasi topilmagan fan (huquqshunoslik)
   va alohida nizomli chet tili yoqilmagan.
4. **Bizning tanlov, rasmiy qoida emas:** 30 kishi, 50 / 14 shkala, savol ogʻirligi, teng ogʻirlikdagi balldan past
   tushmaslik. Matematikada 14 kuchli oʻquvchiga 4–5 ball ortiq berishi mumkin; oʻzgartirish uchun 10–20 ta haqiqiy natija
   kerak. Shuning uchun ekranda «rasmiy sertifikat bali» deyilmaydi.
5. **Yozma qism** kiritilmaydi va hisoblanmaydi; bunday fanda ball «test qismi bali» deb yoziladi. a va b bandli savolni
   ustoz ikkita alohida savol qilib kiritadi.
6. **Oʻquvchi va ota-onaga** ball va daraja hozircha koʻrsatilmaydi (egasining qarori kutiladi).
