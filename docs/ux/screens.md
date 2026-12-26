# Ekranlar xaritasi va oqimlar (T-017a)

> Manba: [11-ux.md](../11-ux.md) §2 (tuzilma), [01-requirements.md](../01-requirements.md) (FR),
> [02-roles-permissions.md](../02-roles-permissions.md) §4 (ruxsat kodlari). Har UI vazifasi shu
> hujjatdagi ekran ID'siga havola qiladi (`MT-02`, `W-14`). Ekran qo'shilsa/o'zgarsa — shu yerda.
> FR qamrovi CI'da tekshiriladi (`packages/contracts/src/ux-coverage.test.ts`): 01 dagi har FR
> §3 jadvalida bo'lishi shart.

## 0. Konvensiyalar

**ID:** `MT` — Mini App Ustoz · `MG` — Mini App Ota-ona · `MS` — Mini App xodim rejimi
(Director/Admin) · `M-STU` — Mini App Oʻquvchi · `W` — web panel · `B` — bot · `C` — umumiy (hamma kanal).

**5 holat (har ekranda majburiy, 11-ux §4.6)** — standart xatti-harakat; ekranda faqat farqi yoziladi:

| Holat       | Standart                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Yuklanmoqda | Skeleton (ekran tuzilmasi shaklida), spinner emas; 300 ms dan tez bo'lsa ko'rsatilmaydi                                              |
| Bo'sh       | Nima uchun bo'shligi + keyingi qadam (tugma yoki matn). Masalan: "Bugun darsingiz yo'q · Jadvalni ko'rish"                           |
| Xato        | `@lg/i18n` `errorMessages[code]` + "Qayta urinish"; `requestId` "Batafsil" ichida (xabar berish uchun)                               |
| Offline     | Yuqorida ingichka chiziq "Internet yo'q"; keshdagi ma'lumot ko'rsatiladi; yozish — faqat offline navbatli ekranlarda (davomat, baho) |
| Ruxsat yo'q | 403/404 — "Bu sahifa siz uchun emas" + bosh sahifaga qaytish; deep link begona obyektga olib borsa ham shu                           |

**Ruxsat ustuni:** endpoint'dagi `@RequirePermission` kodi (bir nechtasi — vergul bilan). 🔸 — scope
service'da (o'z guruhi/farzandi). `auth` — faqat tizimga kirgan bo'lish (`@Authenticated`).

**Telegram boshqaruvlari (Mini App):** `MainButton` — ekranning asosiy amali (ustunda **qalin**);
`BackButton` — har ichki ekranda; ichki "Orqaga" tugmasi chizilmaydi.

## 1. Mini App

### 1.1 Umumiy (C)

| ID   | Ekran                 | Maqsad                                             | Ma'lumotlar                                                                                                              | Amallar                                                                                                                    | Ruxsat |
| ---- | --------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------ |
| C-01 | Kirish (splash)       | `initData` → token (T-007)                         | —                                                                                                                        | avtomatik; logotip animatsiyasi birinchi ekran tayyor bo'lguncha (T-242); xato bo'lsa "Botda /start bosing"                | —      |
| C-02 | Rol tanlash           | Bir nechta rol (FR-AUTH-5)                         | rollar ro'yxati                                                                                                          | rolni tanlash (eslab qolinadi)                                                                                             | —      |
| C-03 | Xush kelibsiz (Q-111) | `TELEGRAM_NOT_LINKED`                              | raqam ulashish, «Men oʻquvchiman» (kod), nomaʼlum raqam → soʻrov, kutish                                                 | **MainButton «📱 Raqamni ulashish»** → `requestContact` → server bogʻlaydi → ilova ochiladi; eski klient — «Botga qaytish» | —      |
| C-04 | Sozlamalar            | Rol almashtirish, bildirishnomalar, til (uz)       | joriy rol, bildirishnoma turlari; ota-onada — farzand boʻyicha turlar va haftalik hisobot kuni (T-266, `/notifications`) | rol almashtirish, turlarni yoqish/o'chirish                                                                                | auth   |
| C-05 | Fikr-mulohaza         | Xato/taklif (T-118)                                | avtomatik kontekst                                                                                                       | **Yuborish** (matn + skrinshot)                                                                                            | auth   |
| C-06 | Tanishtiruv           | Birinchi ochilish: rolga qarab 3 kartochka (T-125) | Ustoz / Ota-ona / Direktor-Admin toʻplami                                                                                | **Keyingi** → **Boshlash**; BackButton — oldingisi; koʻrilgani CloudStorage'da; deep link bilan — oʻtkaziladi              | auth   |

### 1.2 Ustoz (MT) — pastki menyu: Bugun · Guruhlarim · Jadval · Profil

| ID     | Ekran                    | Maqsad                                                         | Ma'lumotlar                                                                                                                     | Amallar                                                                                                                         | Ruxsat                       |
| ------ | ------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| MT-01  | Bugun                    | Bugungi darslar, belgilanmagan davomat                         | darslar (vaqt, guruh, xona, holat), ogohlantirish, «Oʻquvchilar natijasi» (T-227)                                               | darsni ochish → MT-02                                                                                                           | group.view 🔸                |
| MT-02  | Dars (davomat + baho)    | 20 kishini ≤ 20 s, baho bilan birga (FR-ATT-1/2, FR-GRD-1)     | o'quvchilar (standart ✅), ism yonida baho katagi (0–5 — qator ostida), oldindan aytgan — «Sababli», kelmaganda sababi (BR-31a) | teginish: Keldi → Kelmadi → Kechikdi, kelganga ✏️ izoh, baho; **Saqlash · 18/20 keldi, 6 baho**; xulosa; 3 daq tuzatish (T-217) | attendance.mark 🔸🟡         |
| MT-03  | Davomat — offline navbat | Sinxronlanmagan yozuvlar (FR-ATT-6)                            | navbat ro'yxati, oxirgi urinish                                                                                                 | "Hozir yuborish"                                                                                                                | attendance.mark              |
| MT-04  | Guruhlarim               | Joriy guruhlar (Q-64)                                          | guruh, kurs, o'quvchilar soni, rol (main/assistant)                                                                             | guruhni ochish → MT-05                                                                                                          | group.view 🔸                |
| MT-05  | Guruh                    | O'quvchilar, testlar, e'lon                                    | o'quvchilar, davomat %, oxirgi baholar                                                                                          | o'quvchi → MT-06; testlar → MT-07; kodlar → MT-05a; e'lon (main) → MT-10                                                        | group.view 🔸                |
| MT-05a | Oʻquvchi kodlari         | Titul/Excel uchun ustozning oʻz 3 xonali kodlari (T-128, Q-92) | oʻquvchi, kod (1–999), taklif, titulda `007`                                                                                    | kod kiritish/oʻzgartirish; MainButton «Saqlash»; band/takror — xato                                                             | test.manage + ustoz 🔸       |
| MT-06  | O'quvchi profili         | Davomat, baho, izohlar (field-level 02 §3)                     | davomat kalendari, baholar, izohlar (ota-ona telefoni yo'q, Q-63)                                                               | izoh yozish (visibility)                                                                                                        | student.view 🔸, grade.write |
| MT-07  | Testlar                  | Guruh testlari (FR-GRD-3)                                      | testlar (sana, maks. ball, holat)                                                                                               | **Test yaratish** (main); test → MT-08                                                                                          | test.manage 🔸               |
| MT-08  | Test natijalari / import | Excel import ko'rib chiqish (FR-GRD-4, BR-35)                  | ustun moslash, moslik (ID → ism → fuzzy taklif), xatolar                                                                        | moslashni tasdiqlash; **Import qilish**; e'lon qilish                                                                           | test.manage 🔸               |
| MT-09  | Jadval                   | Haftalik kalendar, o'rinbosar darslari                         | haftalik darslar, o'rinbosar belgisi                                                                                            | darsni ochish → MT-02                                                                                                           | group.view 🔸                |
| MT-10  | E'lon yuborish           | O'z guruhiga e'lon (faqat main)                                | matn, fayl, oldindan ko'rish                                                                                                    | **Yuborish** (tasdiqlash oynasi)                                                                                                | announcement.send 🔸         |
| MT-11  | Profil va oylik          | Oylik hisob (FR-SAL-4, Q-33)                                   | oylar, tafsilot (o'quvchi + summa)                                                                                              | oyni ochish                                                                                                                     | payroll.view_own             |
| MT-12  | Onlayn test yaratish     | «3 daqiqada test» (FR-TST-1, ADR 0013)                         | nomi, guruh, savollar soni (sanoq qatori), fayl; «Qoʻshimcha» yopiq: vaqt, oyna, bloklar, yozma, shkala; shablon chiplari       | **Davom etish** → MT-13                                                                                                         | test.manage                  |
| MT-13  | Kalit                    | Erkin formatdagi kalit (FR-TST-2, BR-44)                       | bitta matn maydoni, jonli katakcha-preview, aniq xato                                                                           | MainButton «Saqlash va ochish»; kalitni tuzatish → qayta baholash (BR-46)                                                       | test.manage                  |
| MT-15  | Savol-javoblar           | Guruh ogʻzaki soʻrovlari (FR-GRD-7, T-319)                     | mavzu, sana, «7/9 oʻtdi» chipi                                                                                                  | MainButton «Yangi savol-javob» → MT-16; bosilsa → MT-16 (tahrir)                                                                | grade.write                  |
| MT-16  | Savol-javob kiritish     | Mavzu va «Oʻtdi / Oʻtmadi» (BR-48)                             | mavzu, sana, roʻyxat: har oʻquvchiga ✅/❌ bir bosishda (qayta bosish — belgisiz), izoh; 3 kundan keyin — faqat koʻrish         | MainButton «Saqlash · 1/2 oʻtdi»; «Oʻchirish» (tasdiq bilan)                                                                    | grade.write                  |
| MT-14  | Onlayn test sahifasi     | Topshirish jarayoni va tahlil (FR-TST-3…7)                     | topshirganlar N/M, roʻyxat, oʻrtacha, «Eng qiyin 5 savol», qayta baholash xulosasi                                              | guruhga yuborish, yopish, kalitni tuzatish, Excel/PDF                                                                           | test.manage                  |

### 1.3 Ota-ona (MG) — pastki menyu: Asosiy · Natijalar · To'lovlar · Ko'proq

| ID    | Ekran             | Maqsad                                     | Ma'lumotlar                                                                                                                       | Amallar                                          | Ruxsat            |
| ----- | ----------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------- |
| MG-01 | Asosiy            | Farzand holati bir qarashda                | farzand almashtirgich, bugun keldi/kelmadi, keyingi dars, balans, «Dekabr toʻlangan» → MG-05a chek (T-529), oxirgi natija (T-227) | "To'lash" (qarz bo'lsa) → MG-06                  | student.view 🔸   |
| MG-02 | Natijalar         | Davomat, baho, izoh, test (FR-GRD-5)       | davomat kalendari, baholar, `guardian` izohlar, testlar, grafik                                                                   | test → MG-03                                     | results.view 🔸   |
| MG-03 | Test natijasi     | Bitta test (Q-42: o'rin yo'q)              | ball, bo'limlar, guruh o'rtachasi                                                                                                 | —                                                | results.view 🔸   |
| MG-04 | Hisobot           | Haftalik/oylik hisobot (FR-RPT-2/3)        | davr, davomat x/y, o'rtacha baho, izohlar, PDF                                                                                    | PDF yuklab olish                                 | results.view 🔸   |
| MG-05 | To'lovlar         | Balans, invoice'lar, tarix (FR-PAY-7)      | balans (`−Σ ledger`), invoice'lar, to'lovlar, cheklar                                                                             | chek PDF; **To'lov qilish** → MG-06              | billing.view 🔸   |
| MG-06 | To'lov qilish     | Rekvizit va chek (FR-PAY-3, ≤ 5 qadam)     | qarz summasi, karta rekvizitlari (nusxalash); karta yo'q — sababi va «Markazga yozish» (T-527)                                    | farzand → summa → rasm/PDF → izoh → **Yuborish** | payment.submit 🔸 |
| MG-07 | Chek holati       | Yuborilgan chek kuzatuvi (BR-13)           | holat (tekshirilmoqda/tasdiqlandi/rad + sabab)                                                                                    | rad etilsa — qayta yuborish                      | payment.submit 🔸 |
| MG-08 | Darsga kelolmaydi | Oldindan sababli xabar (FR-ATT-7)          | farzand, yaqin dars kunlari, Kasal · Oilaviy sabab · Boshqa                                                                       | **Yuborish**                                     | absence.notify 🔸 |
| MG-09 | Murojaat          | ~~Savol → ticket~~ → MG-12 (ADR 0012)      | murojaatlar va javoblar                                                                                                           | **Yuborish**                                     | ticket.create     |
| MG-10 | Jadval            | Farzand jadvali                            | haftalik darslar                                                                                                                  | —                                                | student.view 🔸   |
| MG-11 | Ko'proq           | 4-tab menyusi (11-ux §2)                   | MG-08, MG-09, MG-10, C-04, C-05 havolalari                                                                                        | —                                                | auth              |
| MG-12 | Xabarlar          | Markaz bilan yozishma (FR-MSG-1, ADR 0012) | yozishma (kun ajratgichi), boʻsh holatda yoʻriqnoma                                                                               | **Yuborish** (matn); javob shu yerga va botga    | chat.write        |

### 1.4 Xodim rejimi (MS) — Bugun · Navbat · So'rovlar (Director) · Qidiruv

| ID     | Ekran                   | Maqsad                                            | Ma'lumotlar                                                                                                                                                                                                                                                                                                                                                     | Amallar                                                                                                                                                                                                                                                                                | Ruxsat                             |
| ------ | ----------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| MS-01  | Bugun / dashboard       | Kutayotgan ishlar + ixcham KPI (FR-DASH-5, T-220) | «Kutayotgan ishlar»: har belgilanmagan dars, cheklar, so'rovlar, oldingi kunlarning davomatsiz darslari, yangi lidlar, qo'shilish/bog'lanish so'rovlari, kelmaganlar — gap+izoh (T-527); keyin 4 tezkor amal (To'lov, Davomat, Qarzdorlar, Yangi o'quvchi; T-530), «Qabul» — faqat ishi bor qatorlar, «Oʻquvchilar natijasi» (T-227), tushum va bugungi davomat | ish → aynan o'sha joy (dars davomati, navbat); hech biri yo'q va hamma son kelgan — «Hammasi joyida»; ko'rsatkich → ro'yxat                                                                                                                                                            | stats.operational                  |
| MS-02  | Chek navbati            | Tasdiqlash (FR-PAY-4, ≤ 3 teginish)               | chek rasmi (zoom), summa, o'quvchi, dublikat ogohl.                                                                                                                                                                                                                                                                                                             | **Tasdiqlash** (summa tahriri) / Rad etish (sabab shabloni)                                                                                                                                                                                                                            | payment.review                     |
| MS-03  | Tasdiqlash so'rovlari   | Director qarori (02 §5)                           | tur, so'rovchi, sabab, payload, muddat                                                                                                                                                                                                                                                                                                                          | **Tasdiqlash** / Rad etish (izoh)                                                                                                                                                                                                                                                      | approval.decide                    |
| MS-04  | Qidiruv                 | O'quvchini topish                                 | ism/telefon/kod natijalari                                                                                                                                                                                                                                                                                                                                      | kartochka → MS-05                                                                                                                                                                                                                                                                      | student.view                       |
| MS-05  | O'quvchi kartochkasi    | Tez ma'lumot (qarz, ota-ona)                      | guruhlar, qarz (birinchi hisob yozilguncha «Hisoblanmoqda…», T-527), «Dekabr toʻlangan» → toʻlov va cheki (T-529), ota-ona telefoni, «Ketdi» (T-530)                                                                                                                                                                                                            | qo'ng'iroq (`tel:`); **Ketdi** → sana → tasdiq (qarzi oldindan aytiladi): hamma guruhdan chiqadi va arxivga o'tadi                                                                                                                                                                     | student.view, billing.view         |
| MS-05a | Guruhdan chiqarish      | MS-05 guruh qatoridan (T-144)                     | oʻquvchi, guruh, boshlangan sana                                                                                                                                                                                                                                                                                                                                | oxirgi kun, sabab (Ketdi / Kursni tugatdi), izoh → **Guruhdan chiqarish**; MS-05 pastida **Arxivlash** (tasdiq; faol guruh boʻlsa bloklangan, Q-93) / **Arxivdan chiqarish**; arxivda — **Butunlay oʻchirish** (Director, ogohlantirish oynasi; pul tarixi boʻlsa xato, Q-124) → MS-04 | `student.manage`, `student.delete` |
| MS-06  | Ko'proq (menyu)         | Ruxsatga qarab bo'limlar (11-ux §2)               | faqat ruxsat bor bandlar, sonlar (badge); 12–14 band, qolgani yig'iladigan «Boshqa boʻlimlar»da (T-530)                                                                                                                                                                                                                                                         | band → ekran; «Boshqaruv panelini ochish»                                                                                                                                                                                                                                              | stats.operational                  |
| MS-07  | To'lov kiritish         | W-13 mobil (FR-PAY-2)                             | o'quvchi, qarz, **oy tugmalari** («Qaysi oy uchun», «Avval dekabr yopiladi»), taqsimot va chekdagi muddat (BR-40, T-529)                                                                                                                                                                                                                                        | oy (summani qo'yadi) yoki summa → usul → **MainButton Saqlash** → chek (PDF, ota-onaga yuborildi)                                                                                                                                                                                      | payment.create                     |
| MS-08  | Qarzdorlar              | W-15 mobil (FR-PAY-7, BR-22)                      | qarz, muddati o'tgan kun, ota-ona, «Xabar bormaydi» belgisi (T-530)                                                                                                                                                                                                                                                                                             | «Xabar bormaydi: N» filtri, qo'ng'iroq, eslatma yuborish, → MS-07                                                                                                                                                                                                                      | billing.view                       |
| MS-09  | Qiziqqanlar             | W-08 mobil (FR-STU-4)                             | holat bo'yicha ro'yxat, manba, izoh                                                                                                                                                                                                                                                                                                                             | yangi qiziqqan, holat, qo'ng'iroq, o'quvchiga aylantirish → MS-10                                                                                                                                                                                                                      | lead.manage                        |
| MS-10  | Yangi o'quvchi          | W-05/06 qisqa forma (FR-STU-1)                    | ism, tug'ilgan sana, ota-ona telefoni, guruh                                                                                                                                                                                                                                                                                                                    | **MainButton Saqlash** → guruhga yozish (BR-3 narx ko'rinadi)                                                                                                                                                                                                                          | student.manage                     |
| MS-11  | Bog'lanish so'rovlari   | W-07 mobil (FR-AUTH-1)                            | noma'lum raqam, ism, kim deb yozgan                                                                                                                                                                                                                                                                                                                             | o'quvchiga bog'lash / rad etish                                                                                                                                                                                                                                                        | student.manage                     |
| MS-12  | Guruhlar                | W-10 ko'rish                                      | guruh, ustoz, jadval, to'lganlik, o'quvchilar                                                                                                                                                                                                                                                                                                                   | o'quvchi → MS-05                                                                                                                                                                                                                                                                       | group.view                         |
| MS-12a | Baholash sozlamasi      | MS-12 → Amallar → Baholash                        | shkala (5 / 100 balli), baholanadigan turlar; shkala almashsa ogohlantirish (BR-33a)                                                                                                                                                                                                                                                                            | saqlash → MS-12                                                                                                                                                                                                                                                                        | group.manage                       |
| MS-13  | Davomat nazorati        | W-12 mobil (FR-ATT-4/5, BR-30)                    | bugungi darslar: belgilangan/yo'q, kelmaganlar                                                                                                                                                                                                                                                                                                                  | darsni ochish (MT-02 ko'rinishi, o'tgan kun — sabab bilan)                                                                                                                                                                                                                             | attendance.edit_past               |
| MS-14  | Murojaatlar             | W-21 mobil (FR-RPT-7)                             | ochiq murojaatlar, xabarlar                                                                                                                                                                                                                                                                                                                                     | javob yozish, yopish                                                                                                                                                                                                                                                                   | ticket.handle                      |
| MS-15  | E'lon yuborish          | W-20 mobil (FR-RPT-5)                             | auditoriya (hamma / guruh / qarzdorlar), matn                                                                                                                                                                                                                                                                                                                   | ko'rib chiqish → **MainButton Yuborish**                                                                                                                                                                                                                                               | announcement.send                  |
| MS-16  | Kassa                   | W-16 mobil (FR-PAY-10)                            | bugungi tushum usul bo'yicha, yopilganmi                                                                                                                                                                                                                                                                                                                        | **MainButton Kunni yopish** (haqiqiy naqd summa)                                                                                                                                                                                                                                       | cash.close                         |
| MS-17  | Chegirma berish         | W-18 (BR-18)                                      | guruh, foiz, sabab; limit                                                                                                                                                                                                                                                                                                                                       | limit ichida — darhol; yuqori — Director'ga so'rov                                                                                                                                                                                                                                     | discount.grant                     |
| MS-18  | Xarajat qo'shish        | W-23 qisqa forma (FR-FIN-1)                       | turkum, summa, sana, izoh                                                                                                                                                                                                                                                                                                                                       | **MainButton Saqlash**                                                                                                                                                                                                                                                                 | expense.manage                     |
| MS-19  | Moliya xulosasi         | W-24/W-27 qisqa (FR-FIN-2, FR-DASH-3)             | oy tushumi, xarajat, foyda, prognoz, qarz jami                                                                                                                                                                                                                                                                                                                  | → «Boshqaruv panelini ochish» (tafsilot)                                                                                                                                                                                                                                               | finance.view                       |
| MS-20  | Guruh tahriri           | W-10 (T-149)                                      | guruh, jadval, ustoz, sig'im                                                                                                                                                                                                                                                                                                                                    | yaratish, holat, jadval, ustoz                                                                                                                                                                                                                                                         | group.manage                       |
| MS-21  | Kurslar va xonalar      | W-09 (T-150)                                      | ro'yxat, arxiv                                                                                                                                                                                                                                                                                                                                                  | forma, arxivlash                                                                                                                                                                                                                                                                       | course.manage                      |
| MS-22  | Darslar kalendari       | W-11 (T-151)                                      | hafta/kun darslari                                                                                                                                                                                                                                                                                                                                              | bekor, ko'chirish, qo'shimcha, bayram                                                                                                                                                                                                                                                  | lesson.manage                      |
| MS-23  | To'liq kartochka        | W-06 (T-152)                                      | ma'lumot, ota-ona, hisob tarixi                                                                                                                                                                                                                                                                                                                                 | tahrir, o'tkazish, muzlatish, kod                                                                                                                                                                                                                                                      | student.manage                     |
| MS-24  | To'lovlar tarixi        | W-17 (T-153)                                      | to'lov, chek                                                                                                                                                                                                                                                                                                                                                    | storno, refund                                                                                                                                                                                                                                                                         | billing.view, payment.reverse      |
| MS-25  | Testlar                 | W-19 (T-154)                                      | testlar, importlar                                                                                                                                                                                                                                                                                                                                              | import                                                                                                                                                                                                                                                                                 | test.manage                        |
| MS-26  | Yetib bormagan xabarlar | W-22 (T-155)                                      | sabab, kim                                                                                                                                                                                                                                                                                                                                                      | qayta yuborish, qo'ng'iroq                                                                                                                                                                                                                                                             | settings.manage                    |
| MS-27  | Xarajatlar, P&L         | W-23/24 (T-156)                                   | xarajat, oylik foyda                                                                                                                                                                                                                                                                                                                                            | tahrir                                                                                                                                                                                                                                                                                 | expense.manage, finance.view       |
| MS-28  | Oyliklar                | W-25 (T-157)                                      | qoralama, tafsilot                                                                                                                                                                                                                                                                                                                                              | tasdiqlash, to'landi, avans                                                                                                                                                                                                                                                            | payroll.manage                     |
| MS-29  | Hisobotlar              | W-26 (T-158)                                      | ko'rsatkichlar                                                                                                                                                                                                                                                                                                                                                  | PDF/Excel yuklab olish yoki botga kartochka (T-215)                                                                                                                                                                                                                                    | stats.operational, finance.view    |
| MS-30  | Prognozlar              | W-27 (T-159)                                      | tushum, xavfli o'quvchilar                                                                                                                                                                                                                                                                                                                                      | → MS-05                                                                                                                                                                                                                                                                                | finance.view                       |
| MS-31  | Xodimlar                | W-28 (T-160)                                      | rol, holat, Telegram                                                                                                                                                                                                                                                                                                                                            | qo'shish, blok, ruxsat                                                                                                                                                                                                                                                                 | staff.manage                       |
| MS-32  | Sozlamalar, usta        | W-29/33 (T-161)                                   | tizim sozlamalari; oxirida «Hisobni noldan boshlash» (`debt.write_off`, T-527)                                                                                                                                                                                                                                                                                  | saqlash                                                                                                                                                                                                                                                                                | settings.manage                    |
| MS-33  | Kim nima qildi          | W-30 (T-162)                                      | jurnal, diff                                                                                                                                                                                                                                                                                                                                                    | filtr                                                                                                                                                                                                                                                                                  | audit.view                         |
| MS-34  | Yordam, sessiyalar      | W-32/36 (T-163)                                   | savol-javob, qurilmalar                                                                                                                                                                                                                                                                                                                                         | sessiyani yopish                                                                                                                                                                                                                                                                       | auth                               |
| MS-35  | Yordamchi (AI)          | Q-114 (T-172)                                     | savol, javob, ekran tugmalari                                                                                                                                                                                                                                                                                                                                   |
| MS-36  | Hisobni noldan boshlash | BR-39, Q-126 (T-194)                              | oy (shu oygacha), jami, oylar va oʻquvchilar boʻyicha qarz                                                                                                                                                                                                                                                                                                      | oy tanlash → sabab → MainButton «Qarzlarni hisobdan chiqarish» → ogohlantirish (ActionSheet) → natija; joriy oy tanlansa — alohida qizil ogohlantirish, «Faqat oldingi oygacha» va tasdiqda oy nomi (T-527); qarz yoʻq — boʻsh holat; eskirgan koʻrinish — 409 xato matni              | debt.write_off                     |
| MS-37  | Xabarlar                | Suhbatlar roʻyxati (FR-MSG-3, ADR 0012)           | qidiruv; Hammasi / Javob kutmoqda / Muammolar; oxirgi xabar, kutayotganlar soni, muammo belgisi                                                                                                                                                                                                                                                                 | suhbat → MS-38; ✏️ yangi xabar                                                                                                                                                                                                                                                         | chat.handle / chat.handle_own      |
| MS-38  | Suhbat                  | Bitta odam bilan yozishma (FR-MSG-2…5)            | yozishma + bot xabarlari (🤖) + yetmaganlar (⚠️), kun ajratgichlari                                                                                                                                                                                                                                                                                             | yozish (Enter), «Javob shart emas», 📞, 👤 → MS-05                                                                                                                                                                                                                                     | chat.handle / chat.handle_own      |

### 1.5 Oʻquvchi (M-STU) — pastki menyu: Bugun · Dars jadvali · Natijalar · Profil

| ID       | Ekran              | Maqsad                                         | Ma'lumotlar                                                               | Amallar                                                         | Ruxsat            |
| -------- | ------------------ | ---------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------- |
| M-STU-01 | Bugun              | Bugungi darslar, xona, ustoz (M-STU-01)        | bugungi darslar (vaqt, guruh, xona, ustoz), keyingi dars                  | dars jadvalini ochish → M-STU-02                                | student.view 🔸   |
| M-STU-02 | Dars jadvali       | Haftalik dars jadvali (M-STU-02)               | haftalik darslar, vaqtlar, guruh nomi, xona, ustoz                        | kunlar boʻyicha saralash                                        | student.view 🔸   |
| M-STU-03 | Natijalar          | Davomat, baholar, testlar, reyting (M-STU-03)  | davomat statistikasi, soʻnggi baholar/izohlar, test ballari, oʻrin (rank) | —                                                               | results.view 🔸   |
| M-STU-04 | Profil             | Shaxsiy profil va guruhlar (M-STU-04)          | ism, kod, maktab, sinf, guruhlar roʻyxati (ota-ona telefoni va qarz yoʻq) | chiqish / rol almashtirish (bir nechta boʻlsa)                  | student.view 🔸   |
| M-STU-05 | Ustozga yozish     | Yozishma (FR-MSG-1)                            | yozishma, boʻsh holatda yoʻriqnoma                                        | **Yuborish**                                                    | chat.write        |
| M-STU-06 | Testlar            | Ochiq va yakunlangan onlayn testlar (FR-TST-3) | test, muddat, qolgan vaqt, ball                                           | «Boshlash» → M-STU-07; natija → M-STU-08                        | results.view 🔸   |
| M-STU-07 | Topshirish         | Javoblar varagʻi / «Tez kiritish» (BR-45)      | ⏱ vaqt, N/M, navigator, fayl, avtosaqlash belgisi                         | javob belgilash, **Topshirish** (boʻsh savollar ogohlantirishi) | results.view 🔸   |
| M-STU-08 | Test natijasi      | Ball, ✅/❌/⬜, boʻlimlar, oʻrin               | natija; ruxsat boʻlsa javoblar                                            | «Javoblarni koʻrish»                                            | results.view 🔸   |
| M-STU-09 | Darsga kelolmayman | Oʻquvchi oldindan aytadi (FR-ATT-7)            | MG-08 bilan bir xil, farzand tanlovisiz                                   | **Ustozga yuborish**                                            | absence.notify 🔸 |

## 2. Web panel (W) — Director/Admin (≥ 1280 px, `Ctrl+K`)

| ID    | Ekran                     | Maqsad                                          | Asosiy ma'lumot / amallar                                                                     | Ruxsat                          |
| ----- | ------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------- |
| W-01  | Kirish                    | Telefon → botda tasdiq (FR-AUTH-3, Q-98)        | telefon → kutish («xabar kelmadimi?», bot havolasi) → bosh sahifa                             | —                               |
| W-03a | Mini App'dan kirish       | Bir martalik kalit (`/handoff#t=`, T-121)       | yuklanmoqda → bosh sahifa; xato → «Telefon raqam bilan kirish»                                | —                               |
| W-04  | Bosh sahifa               | KPI (FR-DASH-1)                                 | tushum, qarz, faol o'quvchilar, davomat %, oqim, navbat soni                                  | stats.operational, finance.view |
| W-05  | O'quvchilar               | Ro'yxat, qidiruv, filtr (FR-STU-5/6)            | qidiruv (`oʻ`/`o'` normalizatsiya), qarzdor/faol/arxiv; yangi o'quvchi                        | student.view, student.manage    |
| W-06  | O'quvchi kartochkasi      | To'liq profil (FR-STU-1/2/3, T-126)             | ma'lumot, ota-onalar, guruhlar, davomat, baho, ledger; kod yaratish/yangilash, Telegram uzish | student.view, student.manage    |
| W-07  | Bog'lanish so'rovlari     | Bot orqali kelgan noma'lum raqamlar (FR-AUTH-1) | so'rov → ota-onani tanlab bog'lash / rad                                                      | student.manage                  |
| W-08  | Qiziqqanlar               | Kanban (FR-STU-4)                               | holatlar, sinov darsi, o'quvchiga aylantirish, manba statistikasi                             | lead.manage                     |
| W-09  | Kurslar va xonalar        | CRUD (FR-ORG-1/2)                               | ro'yxat, forma, arxiv                                                                         | course.manage                   |
| W-10  | Guruhlar                  | Guruh, ustoz, jadval (FR-ORG-3/4/6)             | holatlar, ustoz biriktirish (sana), sig'im, to'qnashuv xabari                                 | group.manage, group.view        |
| W-11  | Jadval (kalendar)         | Darslar (FR-ORG-5)                              | hafta/oy; bekor qilish (sabab), ko'chirish, qo'shimcha dars, o'rinbosar; bayramlar            | lesson.manage                   |
| W-12  | Davomat                   | Guruh × sana jadvali (FR-ATT-4/5)               | o'tgan davomatni tahrirlash (sabab), belgilanmaganlar                                         | attendance.edit_past            |
| W-13  | To'lov kiritish           | ≤ 30 s, sichqonchasiz (FR-PAY-2, `Alt+P`)       | o'quvchi → qarz → summa → usul → Enter; FIFO/qo'lda taqsimlash; chek                          | payment.create                  |
| W-14  | Chek navbati              | Tasdiqlash (FR-PAY-4/5)                         | MS-02 ning keng varianti, dublikatlar                                                         | payment.review                  |
| W-15  | Qarzdorlar                | Aging, eslatmalar (FR-PAY-7, BR-22)             | filtr, saralash, kritik belgisi, eksport                                                      | billing.view                    |
| W-16  | Kassa                     | Kunlik yopish (FR-PAY-10)                       | kutilgan vs sanalgan, farq izohi                                                              | cash.close                      |
| W-17  | To'lov tafsiloti          | Storno/refund (FR-PAY-6/8/9)                    | chek, QR, ledger; storno (shu kun / so'rov), refund (Director / so'rov)                       | payment.reverse, payment.refund |
| W-18  | Chegirmalar               | Ro'yxat va berish (BR-18)                       | limitdan yuqori — so'rov (T-119)                                                              | discount.grant                  |
| W-19  | Testlar va importlar      | Natijalar (FR-GRD-3/4/6)                        | testlar, importlar tarixi, MT-08 bilan bir xil import oqimi                                   | test.manage                     |
| W-20  | E'lonlar                  | Ommaviy xabar (FR-RPT-5)                        | auditoriya, matn+fayl, oldindan ko'rish, yetkazilish statistikasi                             | announcement.send               |
| W-21  | Murojaatlar               | Ticket'lar (FR-RPT-7)                           | ro'yxat, javob                                                                                | ticket.handle                   |
| W-22  | Yetib bormagan xabarlar   | Bloklangan/xato (FR-RPT-6)                      | `TelegramChatBlocked`, sabab, qayta yuborish                                                  | ticket.handle                   |
| W-23  | Xarajatlar                | CRUD (FR-FIN-1)                                 | kategoriya, summa, chek rasmi                                                                 | expense.manage                  |
| W-24  | P&L                       | Oylik foyda-zarar (FR-FIN-2/3)                  | tushum − xarajat − oylik                                                                      | finance.view                    |
| W-25  | Oyliklar                  | Hisob (FR-SAL-1/2/3/5)                          | shartnomalar, qoralama → tasdiqlash → to'landi, avans, tafsilot                               | payroll.manage                  |
| W-26  | Hisobotlar                | To'plam (FR-DASH-2/4)                           | daromad, aging, davomat, cohort, konversiya, ustoz samaradorligi; Excel/PDF                   | stats.operational, finance.view |
| W-27  | Prognozlar                | Tushum, churn (FR-DASH-3, BR-36)                | prognoz oralig'i, xavfli o'quvchilar ("nega")                                                 | finance.view                    |
| W-28  | Xodimlar                  | Admin/Ustoz (T-101)                             | qo'shish (bot havolasi), Telegramni uzish, bloklash, rol, override (02 §4)                    | staff.manage, staff.permissions |
| W-29  | Sozlamalar                | Tizim (FR-SYS-1)                                | markaz, logo, rekvizitlar, to'lov muddati, jarima, vaqtlar, bayramlar, chegirma limiti        | settings.manage                 |
| W-30  | Kim nima qildi            | Jurnal (FR-AUD-1/2/3)                           | filtr, diff, shubhali harakatlar, xodim faolligi                                              | audit.view                      |
| W-31  | Tasdiqlash so'rovlari     | MS-03 ning web varianti                         | ro'yxat, qaror                                                                                | approval.decide                 |
| W-32  | Mening sessiyalarim       | FR-AUTH-7                                       | qurilmalar, chiqish, hammasidan chiqish                                                       | auth                            |
| W-33  | Birinchi ishga tushirish  | Usta (T-117)                                    | markaz → rekvizit → kurs → xona → ustoz → guruh → o'quvchilar → taklif                        | settings.manage                 |
| W-34  | Chek tekshirish (ommaviy) | QR → `/verify/<token>` (FR-PAY-8)               | raqam, sana, summa, holat — PII yo'q                                                          | —                               |
| W-35  | Landing                   | Ommaviy sayt (FR-SYS-4, Faza 4)                 | kurslar, lid formasi                                                                          | —                               |

## 3. FR qamrovi

| FR        | Ekran(lar)                | FR        | Ekran(lar)         | FR        | Ekran(lar)             |
| --------- | ------------------------- | --------- | ------------------ | --------- | ---------------------- |
| FR-AUTH-1 | B-01, C-03, W-07          | FR-GRD-1  | MT-02, MT-06       | FR-RPT-1  | B-02, C-04             |
| FR-AUTH-2 | C-01                      | FR-GRD-2  | MT-06, MG-02       | FR-RPT-2  | B-02, MG-04            |
| FR-AUTH-3 | W-01, W-03a               | FR-GRD-3  | MT-07, W-19        | FR-RPT-3  | MG-04                  |
| FR-AUTH-4 | W-01, W-32                | FR-GRD-4  | MT-08, W-19, B-04  | FR-RPT-4  | C-04                   |
| FR-AUTH-5 | C-02, C-04                | FR-GRD-5  | MG-02, MT-06       | FR-RPT-5  | W-20, MT-10            |
| FR-AUTH-6 | MG-01, W-06               | FR-GRD-6  | MT-08, B-02        | FR-RPT-6  | W-22                   |
| FR-AUTH-7 | W-32                      | FR-PAY-1  | MG-05, W-06        | FR-RPT-7  | MG-12, W-21            |
| FR-ORG-1  | W-09                      | FR-PAY-2  | W-13               | FR-DASH-1 | W-04                   |
| FR-ORG-2  | W-09                      | FR-PAY-3  | MG-06, MG-07, B-03 | FR-DASH-2 | W-26                   |
| FR-ORG-3  | W-10                      | FR-PAY-4  | MS-02, W-14        | FR-DASH-3 | W-27                   |
| FR-ORG-4  | W-10                      | FR-PAY-5  | MS-02, W-14        | FR-DASH-4 | W-26                   |
| FR-ORG-5  | W-11, MT-09               | FR-PAY-6  | W-17, W-18         | FR-DASH-5 | MS-01                  |
| FR-ORG-6  | W-10, W-11                | FR-PAY-7  | W-15, MG-05, B-02  | FR-AUD-1  | W-30                   |
| FR-STU-1  | W-06                      | FR-PAY-8  | W-17, W-34         | FR-AUD-2  | W-30                   |
| FR-STU-2  | W-06                      | FR-PAY-9  | W-17               | FR-AUD-3  | W-30                   |
| FR-STU-3  | W-06                      | FR-PAY-10 | W-16               | FR-SYS-1  | W-29, W-33             |
| FR-STU-4  | W-08                      | FR-SAL-1  | W-25               | FR-SYS-2  | MG-06, W-23, MT-08     |
| FR-STU-5  | W-05, MS-04               | FR-SAL-2  | W-25               | FR-SYS-3  | C-01 (barcha ekranlar) |
| FR-STU-6  | W-05                      | FR-SAL-3  | W-25               | FR-SYS-4  | W-35                   |
| FR-ATT-1  | MT-01, MT-02              | FR-SAL-4  | MT-11              | FR-FIN-1  | W-23                   |
| FR-ATT-2  | MT-02                     | FR-SAL-5  | W-25               | FR-FIN-2  | W-24                   |
| FR-ATT-3  | MT-02, B-02               | FR-ATT-5  | MT-01, W-12, B-02  | FR-FIN-3  | W-24                   |
| FR-ATT-4  | MT-02, W-12               | FR-ATT-6  | MT-03              | FR-ATT-7  | MG-08, M-STU-09, MT-02 |
| FR-ATT-8  | MT-02, MS-13, MT-06, B-02 |           |                    |           |                        |
| FR-MSG-1  | MG-12, B-01               | FR-MSG-4  | MS-38              | FR-TST-3  | MT-14, MG-03           |
| FR-MSG-2  | MS-38, B-01               | FR-MSG-5  | MS-37, MT-01       | FR-TST-4  | MT-14, MG-03, B-02     |
| FR-MSG-3  | MS-37, MS-38              | FR-TST-1  | MT-12              | FR-TST-5  | MT-13, MT-14           |
| FR-TST-2  | MT-13                     | FR-TST-6  | MT-14              | FR-TST-7  | MT-08, MT-14           |
| FR-GRD-7  | MT-15, MT-16              |           |                    |           |                        |

## 4. Bot (B)

| ID   | Oqim / xabar                  | Mazmun                                                                                  | Deep link / tugma         |
| ---- | ----------------------------- | --------------------------------------------------------------------------------------- | ------------------------- |
| B-01 | `/start` + onboarding         | Rozilik → "Raqamni ulashish" (faqat o'z kontakti) → bog'landi / Admin'ga so'rov (T-110) | "Ilovani ochish"          |
| B-02 | Bildirishnomalar              | kelmadi/kech, baho, test, to'lov holati, eslatma, hisobot — 11-ux §6 uslubi (T-109)     | har xabar — aniq ekran    |
| B-03 | Chek rasmi                    | Rasm/PDF botga → `/internal/files` → Mini App MG-06 ochiladi (summa, farzand, izoh)     | `pay_<submissionDraftId>` |
| B-04 | Excel fayl                    | Ustoz `.xlsx` yuboradi → MT-08 ochiladi                                                 | `imp_<importId>`          |
| B-05 | Tasdiqlash so'rovi (Director) | Inline "Tasdiqlash / Rad etish" → API; holat xabari tahrirlanadi                        | `apr_<requestId>`         |
| B-06 | Xodimga kirish tasdig'i       | "Telegram orqali kirish" (ADR 0006) — "Tasdiqlash" tugmasi                              | inline callback           |
| B-07 | `/help`                       | Yordam                                                                                  | —                         |

### «Natijalar» (T-214, ADR 0011)

Davr — kun (T-238: qadam yoki taqvim) / oy / 3 oy / yil (tanlangan oy bilan tugaydi). Har ekranda MainButton
«Botga yuborish» (T-224; Rich Message kartochkasi: raqamlar jadvali + PDF va Excel).

| Kod   | Ekran                      | Kimga                           | Maʼlumot                                                                                             | Kirish                                              |
| ----- | -------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| MR-01 | Natijalar (umumiy)         | Admin, Director, Ustoz          | KPI, guruh/ustoz/kurs kesimi, eʼtibor kerak soni; ustozda (T-219) — oʻz guruhlari, 3 raqam, kesimsiz | MS-01/MT-01 bloki (T-227), MS-06 «Natijalar», MT-11 |
| MR-02 | Guruh jurnali              | Admin, Director, Ustoz          | oʻquvchilar xulosasi, testlar, darslar kesimi                                                        | MS-12 «Jurnal», MT-05 «Jurnal va natijalar»         |
| MR-03 | Oʻquvchi hisoboti          | Xodim, Ustoz, Ota-ona, Oʻquvchi | darsma-dars belgi, testdagi oʻrin, izohlar (ota-onaga ichkisi yoʻq)                                  | MS-05, MT-06, MG-02, M-STU-03 «Toʻliq hisobot»      |
| MR-04 | Test natijalari            | Admin, Director, Ustoz          | oʻrin, foiz, yozmaganlar                                                                             | MT-07/MS-25 «Natijalar va reyting», MR-02           |
| MR-05 | Eʼtibor talab qiladiganlar | Admin, Director, Ustoz          | sabab (davomat / uyga vazifa / test) va raqamlar                                                     | MR-01 KPI plitkasi                                  |

## 5. Deep link'lar (`startapp`)

Format: `https://t.me/<bot>/app?startapp=<prefiks>_<id>` (≤ 64 belgi, `[A-Za-z0-9_-]`). Mini App router
prefiksni ekranga moslaydi; obyektga ruxsat bo'lmasa — "Ruxsat yo'q" holati (11-ux §4.9).
Link boshqa rol uchun bo'lsa (masalan, Ustoz+Ota-ona `att_` ni Ota-ona rolida ochdi) va foydalanuvchida
o'sha rol bor — avtomatik shu rolga o'tiladi (tanlov ekranisiz) va rol eslab qolinadi; rol yo'q bo'lsa —
"Ruxsat yo'q". Ekran hali qurilmagan bo'lsa — bosh sahifa (`apps/miniapp/src/deep-link.ts` `SCREEN_PATHS`).
Bot xabaridagi `web_app` tugmasi `start_param` bermaydi — havola tugma URL'ida `?startapp=` boʻlib keladi
(`payload.appLink`, T-276); Mini App avval `start_param`, boʻlmasa URL'ni oʻqiydi.

| Prefiks | Ekran    | Kimga                           | Manba                             |
| ------- | -------- | ------------------------------- | --------------------------------- |
| `att_`  | MT-02    | Ustoz                           | eslatma "davomat belgilanmagan"   |
| `les_`  | MG-01    | Ota-ona                         | kelmadi/kech xabari               |
| `res_`  | MG-02    | Ota-ona                         | baho/izoh xabari                  |
| `tst_`  | MG-03    | Ota-ona                         | test natijasi e'loni              |
| `rep_`  | MG-04    | Ota-ona                         | haftalik/oylik hisobot → MR-03    |
| `bil_`  | MG-05    | Ota-ona                         | qarz eslatmasi                    |
| `pay_`  | MG-06    | Ota-ona                         | chek rasmi botga yuborilganda     |
| `sub_`  | MG-07    | Ota-ona                         | chek tasdiqlandi/rad etildi       |
| `tik_`  | MG-09    | Ota-ona                         | murojaatga javob                  |
| `imp_`  | MT-08    | Ustoz                           | Excel botga yuborilganda          |
| `pay_q` | MS-02    | Admin/Director                  | yangi chek navbatda               |
| `apr_`  | MS-03    | Director                        | tasdiqlash so'rovi                |
| `stu_`  | MS-05    | Admin/Director                  | o'quvchi bo'yicha xabar           |
| `lnk`   | MS-11    | Admin/Director                  | yangi bog'lanish so'rovi          |
| `stk_`  | MS-14    | Admin/Director                  | ota-ona murojaati                 |
| `nat`   | MR-01    | Admin/Director/Ustoz            | «Natijalar» bosh ekrani           |
| `jrn_`  | MR-02    | Admin/Director/Ustoz            | guruh jurnali (havola)            |
| `rst_`  | MR-03    | Xodim, Ustoz, Ota-ona, Oʻquvchi | oʻquvchi hisoboti                 |
| `rts_`  | MR-04    | Admin/Director/Ustoz            | test natijalari                   |
| `otst_` | M-STU-07 | Oʻquvchi                        | «Test ochildi», muddat eslatmasi  |
| `msg`   | MG-12    | Ota-ona, Oʻquvchi               | markaz javobi, kelmadi/kechikdi   |
| `myres` | MG-02    | Ota-ona, Oʻquvchi               | natija oʻzgardi (kalit tuzatildi) |

**Ish tugmasi (T-262).** Ota-ona/oʻquvchi xabari ostida bitta tugma, matni turga qarab
(`apps/api/src/modules/notifications/notify-actions.ts`):

| Tur                                                                           | Tugma              | Havola                             |
| ----------------------------------------------------------------------------- | ------------------ | ---------------------------------- |
| test natijasi, baho, haftalik/oylik hisobot, natija oʻzgardi                  | «Natijani koʻrish» | `rep_<studentId>` (yoʻq — `myres`) |
| hisob yaratildi, qarz eslatmasi                                               | «Toʻlash»          | `pay_<studentId>`                  |
| markaz javobi, murojaatga javob, kelmadi, kechikdi                            | «Javob yozish»     | `msg`                              |
| test ochildi, muddat eslatmasi                                                | «Testni boshlash»  | `otst_<testId>`                    |
| qolganlari (eʼlon, bogʻlanish tasdiqlandi, chek tasdiqlandi, xodim xabarlari) | «Ilovani ochish»   | — (`payload.appLink` boʻlsa — shu) |

## 6. Asosiy oqimlar

### 6.1 Davomat (FR-ATT-1…3, BR-30/31)

```mermaid
sequenceDiagram
  actor U as Ustoz
  participant M as Mini App (MT-02)
  participant A as API
  participant W as Worker
  actor O as Ota-ona
  U->>M: Bugun → dars (standart ✅)
  U->>M: 2 ta ❌, MainButton "Saqlash (18/20)"
  M->>A: POST attendance (Idempotency-Key, client_mutation_id)
  Note over M: offline bo'lsa — MT-03 navbat, keyin sinxron
  A->>A: canMarkAttendance (BR-30) + AttendanceMarked (outbox)
  A-->>M: 200 · "3 daqiqa tuzatish mumkin"
  W->>W: 3 daq kutish (BR-31), tuzatilsa bekor
  W->>O: "Ali bugun … darsiga kelmadi. Nega kelmadi?" [Kasal · Oilaviy sabab · Boshqa] (BR-31a; oʻquvchiga ham)
```

### 6.2 Chek yuborish → tasdiqlash (FR-PAY-3/4, BR-13/15)

```mermaid
sequenceDiagram
  actor O as Ota-ona
  participant B as Bot / MG-06
  participant A as API
  actor D as Admin (MS-02 / W-14)
  O->>B: To'lov qilish → rekvizit (nusxa) → bank ilovasi
  O->>B: rasm/PDF + summa + izoh
  B->>A: fayl (T-019) + submission (pending_review)
  A-->>O: "⏳ Tekshirilmoqda" (keyin shu xabar tahrirlanadi)
  A->>D: bot: "💳 Yangi chek" [pay_q]
  D->>A: Tasdiqlash (summa tahriri) / Rad etish (sabab)
  A->>A: ledger kredit + PDF chek (confirmed) | rejected
  A-->>O: "✅ Tasdiqlandi" + PDF | "❌ Rad etildi: sabab"
  Note over A,D: 24 soat ko'rilmasa — Director'ga eslatma
```

### 6.3 To'lov kiritish (Admin, W-13, ≤ 30 s)

```mermaid
flowchart LR
  K["Alt+P"] --> Q[O'quvchi qidiruv] --> Debt[Qarz ko'rinadi] --> Sum[Summa] --> M[Usul] --> E[Enter]
  E --> Alloc{Taqsimlash}
  Alloc -->|FIFO standart| Save[To'lov + ledger]
  Alloc -->|qo'lda| Save
  Save --> PDF[PDF chek] --> Bot[Ota-onaga botda]
```

### 6.4 Ota-ona onboarding (FR-AUTH-1, T-110)

```mermaid
flowchart TD
  S["/start"] --> C[Maxfiylik roziligi] --> P["Raqamni ulashish (faqat o'z kontakti)"]
  P --> F{Raqam bazada?}
  F -->|ha| L[Bog'landi → farzandlar ro'yxati → Mini App MG-01]
  F -->|yo'q| R[Admin'ga so'rov W-07 → "Markazga murojaat qiling"]
  R --> A{Admin}
  A -->|bog'ladi| L
  A -->|rad| X[Sabab bilan xabar]
```

### 6.5 Tasdiqlash so'rovi (02 §5, T-119)

```mermaid
sequenceDiagram
  actor Ad as Admin
  participant A as API
  actor Dir as Director
  Ad->>A: limitdan katta chegirma / kechikkan storno / refund (sabab majburiy)
  A->>Dir: bot: inline "Tasdiqlash / Rad etish" [apr_]
  alt 48 soat ichida qaror
    Dir->>A: qaror (+ izoh)
    A->>A: amal bitta tranzaksiyada + audit
  else muddat tugadi
    A->>A: expired
  end
  A-->>Ad: natija xabari
```

### 6.6 Excel import (FR-GRD-4, BR-35)

```mermaid
flowchart LR
  Up[".xlsx: botga (B-04) yoki MT-08"] --> Map[Ustunlarni moslash — eslab qolinadi]
  Map --> Match["Moslik: ID → aniq ism → fuzzy (faqat taklif)"]
  Match --> Prev[Oldindan ko'rish + xatolar]
  Prev -->|tasdiq| Imp[Atomar import, versiya]
  Imp --> Pub[E'lon qilish → ota-onalarga]
```
