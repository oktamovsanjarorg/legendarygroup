# 04 — Biznes qoidalari

> Bu fayldagi har bir qoida `BR-<raqam>` ID bilan. Kodda `packages/domain`da implementatsiya qilinadi
> va har bir qoida uchun alohida unit test bo'lishi shart (test nomida BR ID).
> ⚠️ belgisi — [10-open-questions.md](10-open-questions.md)da tasdiqlanishi kerak bo'lgan taxmin. Javob kelmaguncha ⚠️ qiymat **standart** sifatida ishlatiladi va sozlamada o'zgartiriladigan qilib yoziladi — agent to'xtamaydi.
>
> **Holat nomlari:** matndagi `PENDING_REVIEW`, `DRAFT` kabi katta harfli nomlar — faqat o'qish uchun. Kodda va DB'da barcha enum qiymatlari **kichik harf, snake_case** (`pending_review`, `draft`, `present`) va `packages/contracts`dagi `as const` massivlardan olinadi.
>
> **Yaxlitlash (umumiy, BR-38):** proporsional summa hamisha bitta domen funksiyasi orqali: `prorate(amount, part, total) = floor(amount × part / total)` (`bigint`, avval ko'paytirish, keyin bo'lish). `total = 0` bo'lsa natija 0. Natija hech qachon `amount`dan katta emas.

## A. Hisob (invoice) va oylik abonement

- **BR-1** To'lov modeli: **oylik abonement**. Har guruhning oylik narxi bor (`group.monthly_price`).
- **BR-2** Hisob davri — kalendar oyi (1-sanadan oxirigacha). **Oy yopish tartibi (qat'iy ketma-ketlik, bitta zanjir job):** 1) o'tgan oy yopiladi — jarimalar (BR-8), bekor qilingan darslar krediti (BR-5), muzlatish krediti (BR-9) hisoblanadi; 2) shundan keyingina yangi oy invoice'lari yaratiladi (**1-sana 00:05**, so'ng shu kuni har soat — server o'sha paytda o'chiq bo'lsa ham oy hisobsiz qolmaydi; hisobi borlar o'tkaziladi, hisobida yo'q guruhi bo'lsa — faqat o'sha qator qo'shiladi, BR-6). 1-qadam muvaffaqiyatsiz bo'lsa 2-qadam boshlanmaydi va alert yuboriladi. To'lov muddati — **⚠️ oyning 10-sanasi** (sozlanadi).
- **BR-3** Oy o'rtasida qo'shilgan o'quvchi: birinchi oy narxi **qolgan darslar soniga proporsional**: _(Q-95: qator guruhga yozilgan zahoti yoziladi.)_
  `prorate(narx, qo'shilgan sanadan oy oxirigacha rejalashtirilgan darslar, oydagi jami rejalashtirilgan darslar)`, so'ng **1 000 so'mga karrali qilib pastga** yaxlitlanadi ⚠️ (o'quvchi foydasiga). "Rejalashtirilgan" = oydagi asl jadval bo'yicha **oddiy** (`kind = 'regular'`) darslar, **bekor qilinganlari bilan** — BR-5 bilan bir xil maxraj (T-190, Q-125). Bekor qilingan dars BR-5 krediti bilan qoplanadi; maxrajdan chiqarilsa, oy o'rtasida kelgan o'quvchi bir darsga ko'proq to'lardi va kreditni ham olardi. Oldindan kiritilgan bayram kunlariga dars generatsiya qilinmaydi — ular jadvalda yo'q.
- **BR-4** Oy o'rtasida chiqib ketgan o'quvchi: shu oy uchun **to'liq** narx olinadi (qaytarish yo'q) ⚠️. Chiqish kechikib kiritilsa (chiqish sanasi o'tgan oyda), chiqqan oydan keyingi, to'lov tegmagan hisob avtomatik bekor qilinadi (T-241); to'lov tekkani — xodim storno/refund bilan hal qiladi. _Ko'chirish (Q-103, T-531):_ guruh oy o'rtasida almashsa, shu oy **bir marta** — faqat eski guruhda hisoblanadi, yangisida keyingi oydan; «To'lov holatini sozlash» va to'xtatilgan guruhning davom etishi ham shu qoidada. Eski guruh to'xtatilgani uchun oy u yerda yozilmagan bo'lsa — yangi guruhda (kelgan kundan), eskisiga keyin qo'shilmaydi.
- **BR-5** Markaz tomonidan bekor qilingan dars (ustoz kasal, bayram, texnik sabab) **o'quvchidan undirilmaydi**: keyingi oy invoice'ida kredit (`prorate(narx, bekor qilingan darslar, oydagi jami rejalashtirilgan darslar)`) yoki qo'shimcha dars bilan qoplanadi (Admin tanlaydi; tanlanmasa oy yopilishida — kredit). _Hisob (2026-11-15 qarori):_ maxraj — oydagi asl jadval bo'yicha oddiy darslar (bekor qilinganlari bilan), asos — o'tgan oy invoice'ida undirilgan o'qish summasi; kredit yangi oy o'qish qatoridan ayriladi (manfiy qator yo'q), ledger'da `credit` yozuvi alohida. BR-9 muzlatish krediti ham shu tartibda. _Aniqlik (T-190, Q-125):_ "undirilgan summa" — o'sha oy qatorining o'z narxi (oldingi oydan qo'llangan kredit qaytarib qo'shiladi, aks holda har oy kredit kichrayib borardi); maxraj va kredit faqat a'zolik oynasida — oy o'rtasida kelgan o'quvchi uchun kelgan kundan, chiqib ketgan uchun chiqqan kungacha bekor qilingan darslar. _Bir marta (D-01a):_ kredit berilgan hisob keyin hisobdan chiqarilsa (BR-39) yoki guruh oy ichida davom ettirilsa, o'sha kredit takrorlanmaydi.
- **BR-6** Bir nechta guruhdagi o'quvchiga har guruh uchun alohida invoice qatori.

## B. Qatnashmaslik va jarima

- **BR-7** O'quvchi **sababsiz qatnashmagan** darslar uchun narx **kamaytirilmaydi** — abonement to'liq to'lanadi (qatnashmaslik o'quvchi zimmasida).
- **BR-8** **Jarima (ixtiyoriy, sozlanadi):** oy davomida sababsiz qatnashmagan darslar soni `N`dan oshsa (standart ⚠️ `N = 3`), har bir ortiqcha qoldirilgan dars uchun `X` so'm (standart ⚠️ `X = 0`, ya'ni o'chirilgan) yoki ota-onaga ogohlantirish. Jarima keyingi oy invoice'iga alohida qator sifatida qo'shiladi, Admin bekor qila oladi (sabab bilan, audit).
- **BR-9** **Sababli** qatnashmaslik (oldindan xabar berilgan yoki Admin tasdiqlagan — kasallik, ma'lumotnoma): jarimaga sanalmaydi, lekin abonement baribir kamaymaydi ⚠️. Uzoq muddatli sababli (≥ 2 hafta, masalan kasalxona) — Admin "muzlatish" (freeze) qiladi: kredit = `prorate(narx, muzlatilgan davrga tushgan rejalashtirilgan darslar, oydagi jami rejalashtirilgan darslar)`, har oy uchun alohida hisoblanadi.
- **BR-10** **Kech qolish:** `≥ 15 daqiqa` ⚠️ kech qolish ota-onaga xabar qilinadi (chegara — sozlamadagi `penaltyConfig.lateThresholdMin`, guruh sozlamasi ustun; xabar va jarima bitta chegaradan, T-191); 3 ta kech qolish = 1 sababsiz qatnashmaslik (jarima hisobi uchun) ⚠️.

## C. To'lovlar

- **BR-11** To'lov usullari: `cash` (naqd), `card` (markazdagi terminal), `bank` (ota-ona kartaga o'tkazdi — chek bilan), `other`. Summa > 0.
- **BR-12** To'lov **avval eng eski ochiq qarzga** taqsimlanadi (FIFO), Admin qo'lda boshqa taqsimlashni tanlashi mumkin. Ortiqcha summa — o'quvchi balansiga (avans).
- **BR-40** To'lov **qaysi muddat uchun** (T-195, T-529, Q-127): har to'lovda `covers_from`–`covers_until` saqlanadi va u **har doim hisobdan chiqadi** — `coverageRange()` (domen): pul BR-12 bo'yicha haqiqatda yopadigan oylar. Boshlanish — eng eski ochiq oy boshi (yoki shu oyda guruhga kelgan kun, BR-3), oy qisman to'langan bo'lsa — to'langan kunlardan keyin; qarz yo'q — hisob yozilmagan birinchi oy (yopiq oydan (BR-39) keyin, joriy oydan oldin emas), avans yetgan oylardan keyin. Ochiq oy o'z qoldig'i to'langanda oxirigacha yopiladi, yetmasa — kunlarga `prorate`; ortgani — keyingi oylarga, har oy **generator yozadigan narxda** (`FutureMonthsRepository`: BR-3, Q-102, Q-103, chegirma; 36 oygacha) — ko'chirish, chiqish, keyinroq boshlanadigan guruh hisobga olinadi. Oy yopilishidagi kredit/jarima oldindan ma'lum emas. Darslari hali rejalanmagan uzoq oy o'rtasida boshlanadigan guruhda ulush noma'lum — o'sha oydan boshlab taklif qilinmaydi. Bir kunga ham yetmasa yoki narx noma'lum bo'lsa — bo'sh. **Oldingi to'lovlardagi `covers_*` manba emas** (bittasi xato bo'lsa keyingilariga ko'chardi). Xodim sana yozmaydi: oy tugmasini bosadi (`coverageMonths()`), summa shu oygacha hamma qarzni yopadigan qilib qo'yiladi; qo'lda yozilgan summa jimgina almashtirilmaydi. API'ga kelgan `coversFrom/coversUntil` e'tiborga olinmaydi. Muddat **faqat yozuv**: pul taqsimoti (BR-12, FIFO) va ledger o'zgarmaydi. _«Dekabr to'langan» (T-529, `paidMonths()`):_ joriy oy hisobi samarali to'lovlar bilan to'liq yopilgan bo'lsa (avans yetgan keyingi oylar bilan); bir qismi — «qisman»; joriy oyga hali to'lanmagan bo'lsa — oldingi oy to'langani; bekor qilingan to'lov, to'lov tegmagan kechirilgan yoki bepul oy «to'langan» deyilmaydi (bir qismi to'lanib, qolgani kechirilgan oy — to'langan: qarz yo'q).
- **BR-13** **O'tkazma chekini tasdiqlash oqimi:**
  ```
  ota-ona yubordi → pending_review ──(Admin tasdiqladi)──► confirmed → ledger'ga kredit → PDF chek → ota-onaga
                                   └─(Admin rad etdi + sabab)──► rejected → ota-onaga sabab
  pending_review 24 soat ichida ko'rilmasa → Director'ga eslatma (har chek uchun bir marta, 09–20)
  ```
  Admin tasdiqlashda summani o'zgartirishi mumkin (chekdagi haqiqiy summa bo'yicha); o'zgarish audit'ga yoziladi.
- **BR-14** Tasdiqlashdan oldin Admin bank ilovasida tushumni tekshirishi kerak (UI'da eslatma). Tasdiqlagan Admin ismi chekda va audit'da.
- **BR-15** Dublikat: bir xil rasm hash'i (tasdiqlangan chek ham) yoki (bir xil summa + 10 daqiqa ichida + bir o'quvchi) — ogohlantirish, bloklamaydi.
- **BR-16** Storno: to'lov o'chirilmaydi, teskari ledger yozuvi yaratiladi. Admin — faqat shu kuni kiritilgan to'lovni; undan keyin — faqat Director. Hamma to'lovi bekor qilingan o'quvchida «To'lov holatini sozlash» (T-145) yana ochiladi — kelgan sanani tuzatish uchun, bir marta (T-527); oldingi oy hisobi (kechirilgani ham) yoki eski qarzi, tugagan/ko'chgan guruhi yoki jarimasi bo'lsa — yopiq qoladi (qarz takrorlanmasin).
- **BR-17** Refund (pulni qaytarish) — faqat Director, sabab majburiy, ledger'da debet.
- **BR-18** Chegirma turlari: foiz (doimiy, enrollment'ga bog'liq), summa (bir martalik). Bir nechta chegirma qo'shilmaydi — invoice qatori uchun **so'mdagi qiymati eng katta** bo'lgani qo'llanadi ⚠️. Admin limiti — 10% (sozlanadi), undan katta — Director (T-119 so'rovi). Summa chegirmasi uchun limit: `summa ≤ prorate(qator narxi, limit%, 100)`. Foiz — butun son 0–100.
- **BR-19** Chek raqami: `LG-{YYYY}-{6 xonali ketma-ket}`, `receipt_counters(year)` qatorini tranzaksiya ichida `UPDATE ... SET last = last + 1 RETURNING last` bilan oladi (har yil 000001 dan, takrorlanmaydi). `receipts` qatori o'zgarmaydi (UPDATE yo'q); storno bo'lsa `receipt_cancellations` yozuvi qo'shiladi va chek "BEKOR QILINGAN" ko'rinadi (holat hisoblanadi).

- **BR-49** Tushum kesimlari (T-521, ADR 0015): har to'lov **guruhga** yoziladi. Hisobga taqsimlangan qism — shu hisob qatori guruhiga; qolgani (avans, qaytarish) — o'quvchining to'lov kunidagi yagona guruhiga (hali boshlamagan bo'lsa — yagona yozilgan guruhiga). Bir nechta guruhda o'qisa, avans hisobga tushguncha «Guruhga bogʻlanmagan». Storno — asl to'lov yozilgan guruh va ustozdan, storno qilingan oyda ayriladi. Joy, fan — guruhning hozirgi belgisi; ustoz — to'lov kunidagi asosiy ustoz. Fan kesimi joy bilan: «Kimyo · Chelak» va «Kimyo · Shahar» — alohida qator. Jami har kesimda bir xil. Umumiy tushum — `finance.view` (Director); ustoz — faqat o'zi asosiy ustoz bo'lgan guruhlar (`GET /reports/revenue/my`, ustoz tokendan olinadi). Kesim faqat o'qiydi: to'lov, hisob va ledger o'zgarmaydi. **Farqi:** ustoz foizi (BR-24) faqat taqsimlangan puldan hisoblanadi, shuning uchun avans turgan oyda kesimdagi tushumdan kam bo'lishi mumkin.

## D. Qarzdorlik

- **BR-20** Qarz = ledger yig'indisi musbat bo'lsa (ishora qoidasi — [05-data-model.md](05-data-model.md) `ledger_entries`). "Muddati o'tgan qarz" — to'lov muddati o'tgan invoice qatorlarining to'lanmagan qismi.
- **BR-21** Eslatmalar: muddatdan 3 kun oldin, muddat kuni, +3 kun, +7 kun. Keyin — haftada 1 marta. Bir o'quvchiga kuniga bitta xabar (jami to'lanmagan summa), faqat Telegram ulangan va «Xabar oladi» (`student_guardians.notify`) yoqilgan ota-onaga — asosiysi birinchi (Q-100, T-191). Ota-ona bildirishnomani o'chira olmaydi.
- **BR-22** Qarz `≥ 1 oylik narx` (chegirma bilan — o'quvchi to'laydigani) va muddatdan `≥ 14 kun` o'tsa ⚠️ — Admin dashboard'ida "kritik" belgisi (avtomatik guruhdan chiqarilmaydi — qaror inson tomonidan).
- **BR-39** Qarzni hisobdan chiqarish ("hisobni noldan boshlash", Q-126): faqat Director (`debt.write_off`), sabab majburiy. Director oxirgi oyni tanlaydi (joriy yoki o'tgan; kelajak — yo'q); shu oygacha (shu oy ham) barcha o'quvchilarning to'lanmagan qoldig'i kechiriladi. Qarz **o'chirilmaydi**: har qator summasi to'langan qismigacha tushiriladi va ledger'ga teskari `write_off` yozuvi qo'shiladi (BR-8 bilan bir xil yo'l); bo'sh va to'lovsiz qolgan hisob — `void`. To'lov emas: kassa, daromad va ustoz foizi (BR-24) o'zgarmaydi. Avans va tanlangan oydan keyingi hisoblar tegilmaydi. Avval ko'rib chiqish (oylar va o'quvchilar bo'yicha summa), tasdiqda ko'rilgan jami yuboriladi — o'rtada to'lov/hisob o'zgarsa 409 `WRITE_OFF_CHANGED`. Har o'quvchiga audit `billing.debt.write_off` (shubhali amal — yuqori xavf). Qayta ishga tushirish xavfsiz (qoldiq qolmaydi). _Yopiq oyni yopgan to'lov storno qilinsa (T-526, egasi 2026-12-24: «undan oldingi hisob kitob qolmasin»):_ yopiq oyning bo'shagan qoldig'i qarz bo'lib **qaytmaydi** — storno tranzaksiyasining o'zida `write_off` bilan kechiriladi, audit `billing.closed_month.forgive` (summa, oylar, to'lov). Bu avans qo'llanishidan oldin bajariladi: boshqa to'lovlar avansi yopiq oyga ketmaydi. Ochiq oylar (qayta ochilgan oy ham) qarzi odatdagidek qaytadi; oy yopilgandan keyin ataylab kiritilgan eski qarz (T-145) ham qaytadi. To'lov qayta kiritilsa, pul yopiq oyga emas, eng eski ochiq oyga tushadi (BR-12). Oy yopish va storno bir-birini kutadi (advisory lock). ⚠️ Chiqarilgan oy yopiq: keyin qo'shilgan a'zolikka shu oy uchun qator yozilmaydi (Q-134, T-233): birinchi hisob — keyingi oydan, oldin to'lagani avans bo'lib qoladi. Yopiq oy hisobdan chiqarish auditidan olinadi (`ClosedMonthRepository`). Qo'lda kiritilgan "tizimdan oldingi qarz" (T-145) bundan mustasno — xodim ataylab yozadi. _Qayta ochish (T-525, egasi 2026-12-20):_ joriy oy xato yopilgan bo'lsa, `billing:reopen-month` (CLI, `ops-reopen-month.yml`) shu oy hisobini **hozir o'qiyotganlarga** qayta yozadi: kechirilgan qator teskari (musbat) `write_off` yozuvi bilan tiklanadi, hisobi yo'qlarga yangi qator (BR-3; qayta ro'yxatdan o'tganlarga — butun oy); avans darhol qo'llanadi (BR-12). Ketgan va arxivdagilarga yozilmaydi, oldingi oylar kechirilganicha qoladi, yopiq oy — bir oy orqaga. Faqat joriy oy uchun; audit `billing.month.reopen` / `billing.month.rebill`.

## E. Ustoz oyligi

- **BR-23** Shartnoma turlari:
  - `FIXED`: oyiga `F` so'm;
  - `PERCENT`: guruh(lar)dan tushgan summadan `P%`;
  - `MIXED`: `F + P%`;
  - qo'shimcha: `PER_LESSON` stavka — o'rinbosar sifatida o'tilgan darslar uchun.
- **BR-24** Foiz bazasi (standart): ustoz guruhlari invoice'lariga **taqsimlangan** to'lovlar ⚠️. Hisob oyi yopilgandan (`APPROVED`) keyin o'tgan oy qarzi to'lansa — u o'sha yopilgan hisobni o'zgartirmaydi, balki **joriy ochiq hisobga** "o'tgan davr tuzatishi (YYYY-MM)" qatori sifatida qo'shiladi (BR-27 bilan mos). Muqobil (sozlama): hisoblangan summa.
- **BR-25** Ustoz o'tmagan dars (o'rinbosar o'tgan): fiks qism `F − prorate(F, o'rinbosar o'tgan darslar, rejalashtirilgan darslar)` bo'ladi, o'rinbosar `PER_LESSON` oladi ⚠️.
- **BR-26** Jarima/bonus — Director qo'lda, sabab bilan.
- **BR-27** Oylik hisob holatlari: `DRAFT → APPROVED → PAID`. `APPROVED`dan keyin o'zgartirish — faqat tuzatish yozuvi (keyingi oyga).
- **BR-28** Avans — keyingi hisobdan avtomatik ushlanadi.
- **BR-50** Hisoblandi / berildi / qoldi (T-522): **hisoblandi** = ishlangan + bonus − jarima; **berildi** = ushlangan avans + berilgan oylik; **qoldi** = hisoblandi − berildi. Oylik har ustozga alohida, to'liq yoki bo'lib beriladi (`payroll_payouts`): faqat tasdiqlangan hisobga, qoldiqdan ko'p emas. Hammaga berilib bo'lsa hisob o'zi `PAID` bo'ladi; «Hammaga berildi» — qolganini birdan yozadi. Xato belgi olib tashlanadi (summa auditda) va hisob `APPROVED` ga qaytadi; hisoblangan summa bunda o'zgarmaydi (BR-27). Oy ichida pul kerak bo'lsa — avans (BR-28). Joriy oy va tasdiqlanmagan o'tgan oy qoralamasi har kecha 03:30 da yangilanadi. P&L oyligi o'zgarmaydi: u hisoblangan summadan olinadi, berilganidan emas. Egasi shartnomasiz — uning guruhlari tushumi oylikka aralashmaydi.

## F. Davomat

- **BR-29** Davomat holatlari: `PRESENT`, `ABSENT`, `LATE(daqiqa)`, `EXCUSED`.
- **BR-30** Ustoz o'zgartirishi mumkin — dars kuni 23:59 gacha. Keyin — Admin, sabab bilan.
- **BR-31** "Kelmadi/kech qoldi" xabari davomat saqlangandan keyin **3 daqiqalik tuzatish oynasi** o'tgach yuboriladi (ustoz xatoni tuzatishga ulguradi; oyna ichida "keldi"ga o'zgarsa — xabar bekor). Oynadan keyingi tuzatishda — tuzatish xabari ("Uzr, xatolik: farzandingiz darsda"). Jami kechikish ≤ 5 daqiqa ⚠️ (Q-19).
- **BR-32** Enrollment sanasidan oldingi va chiqib ketgandan keyingi darslarda o'quvchi ro'yxatda ko'rinmaydi. Arxivdagi o'quvchi guruh ro'yxatlarida (ro'yxat, davomat, guruh to'lovlari, natijalar) umuman ko'rinmaydi — a'zolik sanasi qanday bo'lmasin (T-239); uning o'z tarixi va qarzi saqlanadi.

## G. Baholar va testlar

- **BR-33** Guruh sozlamasi: baho shkalasi (`0–5` standart, yoki `0–100`), baholanadigan turlar (uy vazifasi, faollik).
- **BR-33a** Shkala o'zgartirilsa (Admin/Director, `group.manage`) guruhning saqlangan baholari shu tranzaksiyada yangi shkalaga o'tkaziladi: `round(baho × yangi_max / eski_max)`, yarim — yuqoriga (0–5 → 0–100: ×20; 0–100 → 0–5: 87 → 4). Audit `grade.rescale` (eski/yangi shkala, baholar soni). Shkala o'zgarmasa baholarga tegilmaydi (qayta yuborish xavfsiz).
- **BR-34** Test bali `0..max_score`; foiz = ball / max × 100.
- **BR-35** Excel import: o'quvchi moslashtirish tartibi — 1) o'quvchi ID ustuni bo'lsa, 2) F.I.Sh aniq mosligi guruh ichida, 3) noaniq moslik (fuzzy) — faqat taklif, inson tasdiqlaydi. Topilmagan qator import qilinmaydi va hisobotda ko'rsatiladi. Import atomar (hammasi yoki hech biri), qayta import — mavjud natijalarni yangilaydi (versiya saqlanadi).

- **BR-37** Ustoz baho va izohni dars kuni + 3 kun ichida (oxirgi kun 23:59 gacha) yozadi/tahrirlaydi; keyin — faqat Admin, sabab bilan (audit).

- **BR-41** Onlayn test bali — **millipoint** (`bigint`, ball × 1000), float yoʻq; yakuniy ball `test_results.score_milli`, `score` = pastga yaxlitlangan butun (eski ekranlar). Baholash — `packages/domain` sof funksiyasi (ADR 0013).
- **BR-42** Boʻsh javob — 0 ball, jarima yoʻq (jarima sozlangan boʻlsa ham); yigʻindi 0 dan past emas; `void` savol — hammaga toʻliq ball.
- **BR-43** Normalizatsiya: variant harfi — lotin/kirill (pozitsiya boʻyicha: а б в г д е → a b c d e f), raqam (1→a), katta-kichik; matn — NFKC, kichik harf, apostroflar bitta, oxirgi tinish belgisi yoʻq; raqam — vergul = nuqta, mingliklar ajratgichi, kasr `1/2`; tolerance chegarasi inklyuziv.
- **BR-44** Kalit savollar sonidan farq qilsa yoki variant chegarasidan tashqari harf boʻlsa — saqlanmaydi, aniq xato (qaysi savol).
- **BR-45** Bir oʻquvchi — bir urinish. Vaqt — serverda (`deadline_at`); muddatdan keyin kelgan javob qabul qilinmaydi, urinish avtomatik topshiriladi.
- **BR-46** Kalit oʻzgarsa `key_version + 1`, hamma topshirilgan urinish qayta baholanadi (idempotent); eski natija auditda; oʻquvchi va ota-onaga — faqat natijasi oʻzgarganlarga xabar.
- **BR-48** Savol-javob (T-319, FR-GRD-7): belgi — faqat sanada guruhda boʻlgan oʻquvchiga; qatnashmagan — belgisiz (natija va foizga kirmaydi). Sana kelajakda boʻlmaydi. Ustoz — sanadan 3 kun ichida kiritadi/tahrirlaydi/oʻchiradi (BR-37 bilan bir xil), keyin — Admin/Director. Belgilar har saqlashda toʻliq almashtiriladi (qayta yuborish xavfsiz), har yozish — audit (`oral.write`, `oral.delete`). Reyting (FR-GRD-5) ballariga qoʻshilmaydi; ota-onaga alohida xabar yoʻq — haftalik/oylik xulosada «Savol-javob: 2/3 oʻtdi».
- **BR-47** Xabarlar (ADR 0012): `chat_messages` oʻzgarmaydi; «javob kutilmoqda» — suhbat egasidan kelgan xabardan keyin xodim javobi yoki «Javob shart emas»gacha; bir soatda 30 dan ortiq kiruvchi xabar saqlanadi, lekin xodimga karta yuborilmaydi.

## H. Churn risk (v1 qoidaviy model)

- **BR-36** Ball 0–100, komponentlari (og'irliklar sozlanadi):
  - oxirgi 4 hafta davomat % pasayishi (40%)
  - to'lov kechikishi kunlari (30%)
  - baho tendensiyasi pasayishi (20%)
  - ota-ona botni bloklagan / javob bermaydi (10%)
  - ≥ 60 — "xavfli", haftalik Director xulosasida.
