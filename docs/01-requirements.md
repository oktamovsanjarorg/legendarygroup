# 01 — Funksional talablar

Har bir talab ID'ga ega (`FR-<modul>-<raqam>`). Vazifalar ([09-tasks.md](09-tasks.md)) shu ID'larga havola qiladi.

---

## AUTH — Kirish va identifikatsiya

- **FR-AUTH-1** Ota-ona botga `/start` bosadi → "Telefon raqamni ulashish" tugmasi (Telegram contact) → raqam bazadagi ota-ona raqami bilan mos kelsa, akkaunt bog'lanadi. Mos kelmasa — "Markaz administratoriga murojaat qiling" + admin'ga so'rov tushadi.
- **FR-AUTH-2** Mini App har ochilishda `initData` server tomonda HMAC bilan tekshiriladi (bot token), `auth_date` 24 soatdan eski bo'lsa rad etiladi.
- **FR-AUTH-3** (Q-98) Xodim kirishi faqat Telegram orqali: botda o'z telefon raqamini ulashadi (raqam «Xodimlar»da bo'lishi shart). Web panel: telefon → bot bir martalik tasdiq yuboradi, yoki Mini App'dagi "Boshqaruv panelini ochish" tugmasi (bir martalik 60 soniyalik havola, T-121). Parol va TOTP yo'q.
- **FR-AUTH-4** JWT access (15 daq) + refresh token (30 kun, rotatsiya, httpOnly cookie, qayta ishlatilsa — barcha sessiyalar bekor).
- **FR-AUTH-5** Bir foydalanuvchi bir nechta rolga ega bo'lishi mumkin (masalan Ustoz ham Ota-ona). Mini App rol tanlash ekrani.
- **FR-AUTH-6** Bitta ota-onada bir nechta farzand; bitta farzandda bir nechta ota-ona (ota, ona).
- **FR-AUTH-7** Sessiyalar ro'yxati va "barcha qurilmalardan chiqish".

## ORG — Tashkiliy tuzilma

- **FR-ORG-1** Kurslar (fan/yo'nalish): nomi, darajalar, standart oylik narxi, dars davomiyligi.
- **FR-ORG-2** Xonalar: nomi, sig'imi.
- **FR-ORG-3** Guruhlar: kurs, ustoz(lar), xona, hafta kunlari + vaqt, boshlanish/tugash sanasi, narx (kursdan meros, o'zgartirish mumkin), maks. o'quvchi soni, holat (yig'ilmoqda / faol / to'xtatilgan / yakunlangan).
- **FR-ORG-4** Jadval to'qnashuvini tekshirish: bir xona yoki bir ustoz bir vaqtda ikki guruhda bo'la olmaydi.
- **FR-ORG-5** Dars (lesson) yozuvlari jadval asosida avtomatik generatsiya qilinadi (gorizont: kamida 4 hafta **va** keyingi kalendar oyining oxirigacha — oy boshidagi invoice butun oy darslarini bilishi shart, BR-3/BR-5), bekor qilish / ko'chirish / qo'shimcha dars qo'shish mumkin. Bayram kunlari kalendari.
- **FR-ORG-6** Ustoz almashtirish (vaqtincha — bitta dars uchun; doimiy — sanadan boshlab).

## STU — O'quvchilar

- **FR-STU-1** O'quvchi kartochkasi: F.I.Sh, tug'ilgan sana, jinsi, telefon (ixtiyoriy), maktab/sinf, manba (qayerdan eshitgan), izoh, rasm.
- **FR-STU-2** Ota-ona(lar) bog'lash: F.I.Sh, telefon (asosiy), qarindoshlik.
- **FR-STU-3** Guruhga qo'shish (enrollment) sanasi bilan; guruhdan chiqarish sababi bilan (ketdi / ko'chirildi / tugatdi). Tarix saqlanadi.
- **FR-STU-4** Lid (potensial o'quvchi) ro'yxati: sinov darsi, holat (yangi / qo'ng'iroq qilindi / sinovga keldi / yozildi / rad etdi). Konversiya statistikasi.
- **FR-STU-5** Qidiruv: ism, telefon, guruh bo'yicha; filtrlar (qarzdor, faol, arxiv).
- **FR-STU-7** Taklif havolasi va QR (Q-147): oʻquvchining oʻzi, ota-onasi va butun guruh uchun; oʻquvchi qoʻshilgan zahoti va keyin kartada. Kattalashtirish, yuborish, nusxa, chop etish. Raqami bazadagi bilan bir xil boʻlsa — oʻzi ulanadi, boʻlmasa xodim bitta bosishda tasdiqlaydi. Havola bor har joyda QR ham boʻladi.
- **FR-STU-6** O'quvchi odatda arxivlanadi (soft delete); arxivlangan o'quvchi ro'yxatlarda ko'rinmaydi (faqat «Arxiv» filtri). ⚠️ Arxivdagi, pul tarixi (hisob, to'lov, ledger, chek so'rovi, eslatma) yo'q o'quvchini Director butunlay o'chira oladi (`student.delete`, Q-124); pul tarixi bo'lsa — o'chirilmaydi, arxivda qoladi. **2026-12-29 (egasi, T-568):** ilovada «Butunlay o'chirish» tugmasi yo'q — hech narsa butunlay o'chmaydi, faqat arxivga; «Arxivdan chiqarish» qoladi.
  Guruhda turgan (chiqish sanasi bugundan keyin yoki yoʻq) oʻquvchi arxivlanmaydi — avval guruhdan chiqariladi (Q-93).

## ATT — Davomat

- **FR-ATT-1** Ustoz Mini App'da bugungi darslarini ko'radi → guruh → ro'yxat; har o'quvchi uchun: ✅ keldi / ❌ kelmadi / ⏰ kechikdi (daqiqa, ism oynasida). 📝 «Sababli» qoʻlda qoʻyilmaydi — oldindan aytilganda oʻzi chiqadi (BR-31a).
- **FR-ATT-2** Standart holat "keldi" — ustoz faqat istisnolarni bosadi (tezlik uchun).
- **FR-ATT-3** Davomat saqlangach, "kelmadi" va "kech qoldi" (≥ 15 daq, sozlanadi — BR-10) bo'yicha ota-onaga bot xabari — 3 daqiqalik tuzatish oynasidan keyin, jami ≤ 5 daqiqa (BR-31). Oyna sozlamada 1–30 daqiqa (Q-107): uzunroq oyna — Direktor tanlovi, standart 3 daqiqa maqsadga mos.
- **FR-ATT-4** Davomatni tahrirlash: ustoz — dars kunidan keyin 3 kungacha (shu oy ichida, BR-30); keyin Admin/Director. Sabab ixtiyoriy, har tuzatish audit'ga yoziladi (T-537).
- **FR-ATT-5** Dars boshlanganidan 30 daqiqa o'tib davomat belgilanmasa — ustozga eslatma, 2 soatdan keyin — Admin'ga. 2 soatlik ogohlantirish dars ustozining o'ziga bormaydi (u rahbar bo'lsa ham); botda boshqa rahbar bo'lmasa — boradi (T-587).
- **FR-ATT-6** Offline chidamlilik: internet uzilsa, Mini App davomatni lokal saqlaydi va tarmoq qaytganda yuboradi (idempotent kalit bilan).
- **FR-ATT-7** Ota-ona yoki oʻquvchining oʻzi dars boshlanguncha «Darsga kelolmayman» deb sana va sababini aytadi (Mini App bosh ekrani; bot: /kelolmayman va «🤒 Darsga kelolmayman» tugmasi) → ustoz ro'yxatida «Sababli» oʻzi chiqadi.
- **FR-ATT-8** Kelmagan oʻquvchidan sababi soʻraladi va xodimga koʻrinadi (BR-31a).

## GRD — Natijalar (baholash)

- **FR-GRD-1** Har dars uchun baho (sozlanadigan shkala; standart 0–5 yoki 0–100) — turlari: uy vazifasi, darsdagi faollik (guruh sozlamasida qaysilari yoqilgani).
- **FR-GRD-2** Ustoz izohi — o'quvchi bo'yicha matnli fikr (dars yoki oy bo'yicha). Ota-onaga ko'rinadigan / ichki (faqat xodimlar) belgisi. Ota-onaga atalgani botga ham boradi (BR-31b).
- **FR-GRD-3** Testlar: test yaratish (nomi, sana, guruh, maks. ball, bo'limlar).
- **FR-GRD-4** **Excel import**: `.xlsx` yuklash → oldindan ko'rish → xatolar (topilmagan o'quvchi, noto'g'ri ball) ko'rsatiladi → tasdiqlash. Namuna shablon yuklab olish. Ustozning **oʻz fayli** ham (titul skaneri eksporti ham) oʻqiladi: ism (yoki kod), ball va boʻlim ustunini tizim sarlavha va mazmundan oʻzi topadi (T-583; qoʻlda moslashtirish oynasi yoʻq). Ishonch yetmasa — taxmin qilinmaydi: aniq xabar chiqadi. Fayl uch turda boʻladi (T-586): umumiy ball; har savolga toʻgʻri/notoʻgʻri (0/1, +/−); har savolga a/b/c/d (kalit fayldan, xodimdan yoki kaliti bor testdan). Direktor, Administrator yoki ustoz faylni **botga** tashlasa ham boʻladi: bot qisqa xulosa va «Saqlash» tugmasini beradi, saqlangach natijalar jadvali (toʻgʻri javob, foiz, Rasch — BR-53, eng qiyin savollar) keladi. Bot va ilova bitta koddan foydalanadi.
- **FR-GRD-4a** **Titul kodi (ustoz kodi)** (titul varaq uchun): har ustozning o'z kod bazasi — 3 xonali kod (1–999). O'quvchi guruhga yozilganda guruhning asosiy ustozidagi bo'sh kod **o'zi beriladi** (T-554, Q-146): direktor va administrator uni «Yangi o'quvchi» formasida, guruhga yozishda va o'quvchi kartasida ko'radi va o'zgartira oladi, ustoz — o'z guruhida; tegilmasa taklif qilingani saqlanadi. Band kod yozilsa — kimniki va bo'sh kod aytiladi. Bor kod o'zi hech qachon o'zgarmaydi; bir ustozda kod takrorlanmaydi, turli ustozlarda bir xil kod bo'lishi mumkin. Excel shabloni va importi testni yaratgan ustozning kodlari bilan ishlaydi (titul skaneri qo'shgan nollar — `007` — mos keladi); kod berilmagan o'quvchi — umumiy raqam (`LG-10001`) bilan (T-128, Q-92).
- **FR-GRD-5** Guruh reytingi, o'quvchi progress grafigi.
- **FR-GRD-6** Test natijasi e'lon qilinganda ota-onaga xabar.
- **FR-GRD-7** **Savol-javob** (ogʻzaki soʻrov, T-319): ustoz guruh uchun mavzuni oʻzi yozadi (sana — odatda dars kuni) va har oʻquvchiga «Oʻtdi» / «Oʻtmadi» belgisini qoʻyadi (qatnashmagan — belgisiz), ixtiyoriy qisqa izoh. Natija oʻquvchi va ota-ona «Natijalar»ida, guruh jurnali va oʻquvchi hisobotida («savol-javob 7/9»), haftalik/oylik ota-ona xulosasida koʻrinadi (BR-48).

## PAY — To'lovlar

- **FR-PAY-1** Har kalendar oyining 1-sanasida har faol o'quvchiga **hisob (invoice)** avtomatik yaratiladi (alohida "guruh hisob kuni" yo'q — BR-2) — qoidalar [04-business-rules.md](04-business-rules.md).
- **FR-PAY-2** Admin to'lov kiritadi: o'quvchi, summa, usul (naqd / terminal karta / o'tkazma), qaysi oy(lar) uchun, izoh. Saqlangach PDF chek generatsiya qilinadi va ota-onaga botda yuboriladi. Ulangan (xabar oladigan) ota-ona bo'lmasa chek o'quvchining o'ziga boradi (to'lov eslatmalari — bormaydi) (T-587).
- **FR-PAY-3** **O'tkazma orqali to'lov (ota-ona tomondan):** bot/Mini App'da "To'lov qilish" → markaz karta rekvizitlari ko'rsatiladi (nusxalash tugmasi bilan) → ota-ona Click/Uzum/Payme ilovasidan o'tkazadi → chek skrinshoti/PDF + summa + izoh yuboradi → holat "Tekshirilmoqda" → Admin navbatida paydo bo'ladi.
- **FR-PAY-4** Admin tasdiqlash navbati: rasm, summa, o'quvchi, izoh; tugmalar **Tasdiqlash** (summani tahrirlash mumkin) / **Rad etish** (sabab majburiy). Natija ota-onaga xabar qilinadi; tasdiqlansa — rasmiy PDF chek.
- **FR-PAY-5** Dublikat chekdan himoya: rasm hash'i (perceptual hash) + summa + vaqt bo'yicha o'xshash yuborilgan chek ogohlantiradi.
- **FR-PAY-6** Qisman to'lov, oldindan to'lov (balansga), qaytarish (refund — faqat Director ruxsati bilan), chegirma (doimiy % yoki bir martalik, sabab bilan; masalan aka-uka chegirmasi).
- **FR-PAY-7** Qarzdorlar ro'yxati, avtomatik eslatmalar: to'lov muddatidan 3 kun oldin, muddat kuni, 3/7 kun o'tganda.
- **FR-PAY-8** Chek raqami ketma-ket va o'zgarmas (`LG-2026-000123`), chekda QR kod — tekshirish sahifasiga (haqiqiyligini tasdiqlash).
- **FR-PAY-9** To'lov yozuvi o'chirilmaydi — faqat "bekor qilish" (storno) yozuvi bilan, sabab va audit.
- **FR-PAY-10** Kassa: kunlik yopish (naqd summa sanaladi va tizimdagi bilan solishtiriladi).

## SAL — Ustoz oyligi

- **FR-SAL-1** Ustoz shartnomasi (har ustoz yoki ustoz×guruh darajasida): **fiks** (oyiga X so'm), **foiz** (guruh to'lovlaridan Y%), **aralash** (X + Y%), qo'shimcha: dars uchun stavka (o'rinbosar darslar uchun).
- **FR-SAL-2** Foiz bazasi sozlanadi: _yig'ilgan_ to'lovlar (standart) yoki _hisoblangan_ summa.
- **FR-SAL-3** Oy yakunida hisob-kitob: qoralama → Director ko'rib chiqadi → bonus/jarima qo'shadi → tasdiqlaydi → "to'landi" belgisi. Har qatorning tafsiloti (qaysi o'quvchidan qancha).
- **FR-SAL-4** Ustoz o'z hisob-kitobini Mini App'da ko'radi (faqat o'zinikini).
- **FR-SAL-5** Avans berish va keyingi hisobda ushlab qolish.

## FIN — Moliya

- **FR-FIN-1** Xarajatlar: kategoriya (ijara, kommunal, reklama, oylik, boshqa), summa, sana, izoh, chek rasmi.
- **FR-FIN-2** Foyda-zarar (P&L) oy bo'yicha.
- **FR-FIN-3** Moliyaviy ma'lumotlar faqat Director (va ruxsat berilgan Admin) uchun.

## RPT — Ota-onaga hisobotlar va bildirishnomalar

- **FR-RPT-1** Darhol: kelmadi, kech qoldi, baho (ixtiyoriy, sozlanadi), to'lov tasdiqlandi/rad etildi, chek, test natijasi.
- **FR-RPT-2** Haftalik (standart — yakshanba 19:00; kun markaz bo'yicha bitta, Sozlamalarda, T-568): har farzand bo'yicha — davomat (x/y), o'rtacha baho, ustoz izohlari, to'lov holati. Ma'lumoti yo'q qator (uy vazifasi/faollik o'rtachasi yo'q yoki 0, davrda dars yo'q, oylikda test yo'q) xabarda, PDF'da umuman chiqmaydi (T-579); ota-ona va o'quvchi ilovasida o'rtacha 0 o'rniga «—». To'lov holati (T-580): «Qarzdorlik» faqat muddati o'tgan hisobga; muddati kelmagani — summa va «… gacha». Xabarda havola matni yo'q — ilovani tugma ochadi. Haftada na dars, na baho (test, savol-javob), na izoh bo'lsa haftalik xulosa yuborilmaydi (faqat to'lov qolgan xabar ketmaydi); boshqa farzandniki ketaveradi (T-587).
- **FR-RPT-3** Oylik (oyning oxirgi kuni 18:00, Toshkent vaqti): yuqoridagilar + test natijalari, dinamika grafigi (rasm yoki Mini App havolasi), PDF versiya. Guruhdagi o'rni ota-onaga ko'rsatilmaydi (Q-42). Sarlavhada oy nomi, oydagi hamma e'lon qilingan test (5 tadan ko'pi — «va yana N ta»); aytadigan ma'lumot bo'lmagan farzand uchun oylik xabar yuborilmaydi (T-580). Oxirgi, ota-onaga ko'rinadigan ustoz izohi «📝 Ustoz izohi: …» qatori bo'lib chiqadi (bo'lmasa qator yo'q, ichki izoh hech qachon); oylik xabar va PDF'da to'lov yo'q (T-587).
- **FR-RPT-4** Kimga qanday xabar borishi — markaz bo'yicha **bitta** sozlama (xabar turi × o'quvchi / ota-ona), faqat Director (`settings.manage`), BR-54, T-568. O'quvchi va ota-onaning shaxsiy sozlamasi yo'q (T-265/T-266 bekor). Xodim o'quvchi kartochkasida «Xabar oladi» (`student_guardians.notify`) belgisini o'chirsa — o'sha ota-onaga shu o'quvchi bo'yicha hech qanday xabar bormaydi (davomat, to'lov, eslatma, e'lon — bitta qoida, T-191).
- **FR-RPT-5** Ommaviy e'lon: Admin/Director tanlangan guruh(lar) ota-onalariga xabar yuboradi (rasm/fayl bilan), yetkazilish statistikasi.
- **FR-RPT-6** Telegram cheklovlariga rioya: navbat orqali yuborish (umumiy ≤ 25 xabar/s, bitta chatga ≤ 1 xabar/s), bot bloklangan bo'lsa — belgilanadi va Admin'ga ko'rsatiladi.
- **FR-RPT-7** ~~Ota-onadan murojaat (bot orqali savol) → Admin'ga ticket~~ → **FR-MSG** bilan almashtirildi (ADR 0012, 2026-12-12).

## MSG — Xabarlar (ADR 0012)

- **FR-MSG-1** Ota-ona va oʻquvchi botga istalgan xabar (matn, rasm, ovoz, video, fayl, audio) yoki Mini App'dan matn, rasm yoki PDF yozadi — bitta uzluksiz yozishmaga tushadi; 30 daqiqada bir marta «yetkazildi» tasdigʻi. Oʻz yozishmasida bot xabarlari va eʼlonlar ham koʻrinadi (T-561).
- **FR-MSG-2** Xodimlarga (Director/Admin va bolaning asosiy ustozi) Telegram'da karta keladi; kartaga Reply — javob egasiga boradi. Bir nechta odam tanlansa — har biriga alohida xabar, har biri oʻz yozishmasida (T-561).
- **FR-MSG-3** Mini App «Xabarlar» — Ustoz platformasidagidek (egasi, 2026-12-29, T-561; 34-band «faqat oʻzi yozganlar» oʻrniga): botga kirgan har bir ota-ona va oʻquvchi, rahbarga ulanmagan oʻquvchilar ham (qatori kartasini ochadi); papkalar, qidiruv, guruh va teg filtri (qarzdor va tekin — faqat `payment.review` bilan), suhbat, «Javob shart emas», yangi xabar.
- **FR-MSG-4** Xodim suhbatda shu odamga bot yuborgan hamma xabarni (davomat, toʻlov, hisobot, eʼlon) va yetib bormaganlarini koʻradi.
- **FR-MSG-5** Ustoz faqat hozirgi guruhlaridagi oʻquvchilar va ularning ota-onalari bilan yozisha oladi.

## TST — Onlayn test (ADR 0013)

- **FR-TST-1** Ustoz onlayn test yaratadi: nomi, fayl (PDF/rasm), kalit — bitta sahifada (savollar soni kalitdan sanaladi); kimga: bir nechta guruh, tanlangan oʻquvchilar yoki hozircha hech kim; yordamchi ustoz ham yaratadi (Q-62, T-535); qoʻshimcha — vaqt chegarasi, ochilish oynasi, bloklar (turli ball), yozma savollar, shkala; shablon.
- **FR-TST-2** Kalit erkin formatda kiritiladi (ketma-ket, raqamlangan, kirill, raqam) va saqlashdan oldin katakchalarda koʻrsatiladi; xato aniq aytiladi.
- **FR-TST-3** Oʻquvchi Mini App'da topshiradi: javoblar varagʻi va «Tez kiritish», navigator, avtosaqlash, offline navbat; bir urinish; vaqt server boʻyicha.
- **FR-TST-4** Avtomatik baholash; natija `test_results`ga tushadi (reyting, ota-ona xabari, hisobotlar).
- **FR-TST-5** Kalit tuzatilsa hamma natija qayta baholanadi, oʻzgarganlarga xabar boradi.
- **FR-TST-6** Ustozga savol tahlili: qiyinlik, diskriminatsiya, chalgʻituvchi variantlar, «Eng qiyin 5 savol»; Excel/PDF.
- **FR-TST-7** Qogʻoz test: ustoz oʻquvchi javoblarini qator qilib yoki Excel bilan kiritadi — xuddi shunday baholanadi.

## DASH — Statistika, prognoz, monitoring

- **FR-DASH-1** Director bosh sahifasi: bugungi/oylik tushum, qarz jami, faol o'quvchilar, davomat %, yangi/ketgan o'quvchilar, to'lov tasdiqlash navbati soni.
- **FR-DASH-2** Hisobotlar: daromad (oy, kurs, guruh, ustoz bo'yicha), qarzdorlik yoshi (aging), davomat (guruh/ustoz), o'quvchi oqimi (cohort), lid konversiyasi, ustoz samaradorligi (davomat, o'quvchi saqlash, natija o'sishi).
- **FR-DASH-3** **Prognozlar:**
  - keyingi 1–3 oy tushum prognozi (faol enrollment × narx × tarixiy yig'ilish koeffitsienti);
  - **ketish xavfi (churn risk)** — davomat pasayishi, kech to'lov, baho pasayishi asosida ball (0–100), "xavfli o'quvchilar" ro'yxati;
  - qarzni undirish ehtimoli;
  - guruh to'lishi prognozi.
  - v1 — qoidaviy/statistik model (izohlanadigan); v2 — ML (yetarli tarix to'plangach).
- **FR-DASH-4** Excel/PDF eksport har bir hisobotdan.
- **FR-DASH-5** Mini App'da Director uchun ixcham dashboard.

## AUD — Administrator nazorati

- **FR-AUD-1** Audit jurnali: har bir o'zgarish (kim, qachon, qaysi obyekt, oldingi/yangi qiymat, IP/qurilma). O'zgartirib/o'chirib bo'lmaydi.
- **FR-AUD-2** Director audit'ni filtrlab ko'radi; "shubhali harakatlar": to'lovni bekor qilish, chegirma, davomatni kechiktirib o'zgartirish, tunda kirish.
- **FR-AUD-3** Xodim faolligi: kim nechta to'lov kiritdi, tasdiqlash o'rtacha vaqti.

## SYS — Tizim

- **FR-SYS-1** Sozlamalar: markaz nomi, logotip, karta rekvizitlari, chek shabloni, to'lov muddati kuni (standart 10), jarima qoidalari, bildirishnoma vaqtlari, bayramlar.
- **FR-SYS-2** Fayllar (chek rasmlari, PDF, Excel) S3'da, havolalar vaqtinchalik (presigned URL).
- **FR-SYS-3** Barcha vaqtlar `Asia/Tashkent`; pul — butun so'm (`bigint`, tiyinsiz), formatlash `1 250 000 soʻm` (ming ajratuvchi — U+00A0, so'z — `soʻm` U+02BB bilan).
- **FR-SYS-4** Ommaviy veb-sayt (landing): markaz haqida, kurslar, "yozilish" formasi → lid. (Faza 4)
