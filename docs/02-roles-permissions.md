# 02 — Rollar va ruxsatlar (RBAC + siyosatlar)

## 1. Model

Ruxsat tekshiruvi **uch qatlamli**, har so'rovda uchalasi ham o'tishi shart:

```
1. RBAC (permission)   — "bu rol umuman shu amalni qila oladimi?"        → guard: @RequirePermission('payment.review')
2. Scope (obyekt)      — "aynan shu obyektga (guruh, o'quvchi) tegishlimi?" → service: scope.assertGroup(user, groupId)
3. Policy (qoida)      — "hozir, shu holatda ruxsat etiladimi?"            → domain: canEditAttendance(lesson, user, now)
                          (vaqt chegarasi, summa limiti, holat)
```

- **Deny by default.** Ruxsat katalogida yo'q amal — taqiqlangan. Har endpoint'da `@RequirePermission` bo'lmasa CI testi yiqiladi.
- **Faol rol (active role).** Bir nechta rolga ega foydalanuvchi (masalan Ustoz + Ota-ona) bir vaqtda **bitta rolda** ishlaydi; ruxsatlar birlashtirilmaydi. Rol almashtirish — Mini App/web'da bir tegish. Sabab: huquqlar aralashib ketmasligi va interfeys chalkashmasligi.
- **Ruxsat o'zgarsa darhol kuchga kiradi:** foydalanuvchining `permissions_version` raqami oshiriladi, keyingi so'rovda kesh yangilanadi (token muddatini kutmaydi). Bloklangan xodimning barcha sessiyalari darhol bekor qilinadi.
- **Ruxsat yetmasa — "so'rov" oqimi.** Admin limitdan oshadigan amalni (katta chegirma, eski to'lov stornosi) shunchaki qila olmaydi — **tasdiqlash so'rovi** yaratadi → Director botda/Mini App'da "Tasdiqlash / Rad etish" → amal avtomatik bajariladi (§5).

## 2. Rollar

| Rol      | Kod        | Izoh                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Director | `director` | To'liq huquq (**Director ⊇ Admin** — Admin qila oladigan hamma narsani Director ham qila oladi). **Tizimda bitta Director — buyurtmachi** (`director:transfer` uni almashtiradi, avvalgisi Admin bo'ladi); **oxirgi faol Director'ni o'chirib/bloklab/rolini olib bo'lmaydi**. **Tizim egasi** (`users.is_owner`) bundan tashqari: u ham `director` rolida bo'lib Director ko'radigan hamma narsani ko'radi, lekin "bitta Director" hisobiga kirmaydi — `director:create`, `director:transfer` va oxirgi Director himoyasi uni hisoblamaydi, unga direktorlik o'tkazilmaydi, buyurtmachi Director'i uning sababli Admin'ga tushirilmaydi. Egasining Director rolini istalgan payt olib qo'yish mumkin (Xodimlar → rolni olish); Admin roli alohida qoladi va rol almashtirgichda tanlanadi. Birinchi Director — o'rnatishda CLI buyrug'i bilan yaratiladi (`pnpm cli director:create --phone +998... --name "..."` — so'ng Director botda shu raqamni ulashadi; T-008, Q-98). |
| Admin    | `admin`    | Kundalik operatsiyalar. Director qo'shimcha ruxsat bera oladi (faqat §4 dagi "delegatsiya qilinadigan" ro'yxatdan).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Ustoz    | `teacher`  | Guruhdagi o'rni bo'yicha: **asosiy** (`main`) yoki **yordamchi** (`assistant`). Vaqtincha **o'rinbosar** (`substitute`) — faqat o'sha dars uchun.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Ota-ona  | `guardian` | Faqat o'z farzand(lar)i.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Oʻquvchi | `student`  | Faqat oʻz maʼlumotlari (jadval, oʻz davomati, baho, testlar).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## 3. Scope (obyekt darajasidagi chegaralar)

| Rol                      | Ko'ra oladigan obyektlar                                                                                                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Director, Admin          | Hammasi (filial: hozircha bitta)                                                                                                                                                                                                 |
| Ustoz — asosiy/yordamchi | `group_teachers`da **hozirgi sanada faol** bo'lgan guruhlari, ularning darslari va o'sha guruhga **hozir yozilgan** o'quvchilari. Guruhdan ketgan ustoz eski ma'lumotni ko'rmaydi (Q-64).                                        |
| Ustoz — o'rinbosar       | Faqat o'zi o'rinbosar qilib qo'yilgan **dars(lar)** va shu darsdagi o'quvchilar ro'yxati; dars kuni tugagach kirish yopiladi.                                                                                                    |
| Ota-ona                  | `student_guardians` orqali bog'langan farzandlari. Farzand guruhdan chiqsa yoki arxivlansa ham — **uning tarixi, balansi va qarzi ko'rinadi** (qarzni to'lash uchun kerak). Ota-ona bog'lanishi uzilsa — kirish darhol yopiladi. |
| Oʻquvchi                 | Faqat oʻzi (`students.user_id = joriy foydalanuvchi`); natijalar — ota-onasi botga ulangach (BR-52).                                                                                                                             |

**Ma'lumot maydonlari darajasidagi ko'rinish (field-level):**

| Maydon                      | Director | Admin |                Ustoz                |   Ota-ona    | Oʻquvchi |
| --------------------------- | :------: | :---: | :---------------------------------: | :----------: | :------: |
| Ota-ona telefoni            |    ✅    |  ✅   | ❌ (Director yoqishi mumkin — Q-63) |   o'ziniki   |    ❌    |
| Ustoz izohi `internal`      |    ✅    |  ✅   |           ✅ (o'z guruhi)           |      ❌      |    ❌    |
| O'quvchi to'lov/qarz holati |    ✅    |  ✅   |                 ❌                  | o'z farzandi |    ❌    |
| Ustoz oyligi                |    ✅    |  ❌   |              o'ziniki               |      ❌      |    ❌    |
| Chegirma sababi             |    ✅    |  ✅   |                 ❌                  |      ❌      |    ❌    |
| Audit jurnali               |    ✅    |  ❌   |                 ❌                  |      ❌      |    ❌    |

Field-level filtr API javobini shakllantirishda (serializer) qo'llanadi — UI'da yashirish yetarli emas.

## 4. Ruxsatlar katalogi

Kanonik manba — `packages/contracts/src/permissions.ts` (katalog) va `packages/contracts/src/roles.ts` (`ROLE_PERMISSIONS` matritsasi, `NON_DELEGABLE_PERMISSIONS`, `DELEGABLE_PERMISSIONS`). `roles.test.ts` shu jadvalni qatorma-qator tekshiradi; seed (`packages/db`) matritsani DB'ga sinxronlaydi. Jadval o'zgarsa — uchala joy bitta PR'da.

Belgilar: ✅ ruxsat · 🔸 scope bilan · 🟡 policy bilan (shart §6) · ⬆️ so'rov orqali (Director tasdig'i) · ❌ yo'q · — tegishli emas (shaxsiy amal, rolda yo'q) · **D** — standart yo'q, Director `user_permission_overrides` orqali bera oladi.
RBAC qatlamida ✅/🔸/🟡 = rolda **bor**; ❌/—/D/faqat ⬆️ = rolda **yo'q** (⬆️ — Admin `approval_requests` yaratadi, amalni Director bajaradi).

| Ruxsat kodi              | Tavsif                                             | Director |            Admin             |               Ustoz                |                Ota-ona                 | Oʻquvchi |
| ------------------------ | -------------------------------------------------- | :------: | :--------------------------: | :--------------------------------: | :------------------------------------: | :------: |
| **Xodimlar va tizim**    |                                                    |          |                              |                                    |                                        |          |
| `staff.manage`           | Admin/Ustoz qo'shish, bloklash                     |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |
| `staff.permissions`      | Ruxsat berish/olish                                |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |
| `settings.manage`        | Tizim sozlamalari, karta rekvizitlari, shablonlar  |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |
| `audit.view`             | Audit jurnali                                      |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |
| **Tashkiliy**            |                                                    |          |                              |                                    |                                        |          |
| `course.manage`          | Kurs, xona                                         |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `group.manage`           | Guruh, jadval, ustoz biriktirish                   |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `group.view`             | Guruhlarni ko'rish                                 |    ✅    |              ✅              |                 🔸                 |                   ❌                   |    ❌    |
| `lesson.manage`          | Dars bekor qilish/ko'chirish, o'rinbosar tayinlash |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| **O'quvchilar**          |                                                    |          |                              |                                    |                                        |          |
| `student.manage`         | O'quvchi, ota-ona, enrollment, muzlatish           |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `student.view`           | O'quvchi kartochkasi                               |    ✅    |              ✅              |                 🔸                 |                   🔸                   |    🔸    |
| `student.delete`         | Arxivdagi, pul tarixi yo'q o'quvchini o'chirish ⚠️ |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |
| `lead.manage`            | Lidlar                                             |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| **Davomat va natijalar** |                                                    |          |                              |                                    |                                        |          |
| `attendance.mark`        | Davomat belgilash                                  |    ✅    |              ✅              |                🔸🟡                |                   ❌                   |    ❌    |
| `attendance.edit_past`   | O'tgan davomatni o'zgartirish (sabab ixtiyoriy)    |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `absence.notify`         | "Kela olmaydi" oldindan xabar                      |    ✅    |              ✅              |                 ❌                 |                   🔸                   |    🔸    |
| `grade.write`            | Baho, izoh                                         |    ✅    |              ✅              |                🔸🟡                |                   ❌                   |    ❌    |
| `test.manage`            | Test yaratish, Excel import, e'lon qilish          |    ✅    |              ✅              |         🔸 (oʻz guruhlari)         |                   ❌                   |    ❌    |
| `results.view`           | Baho, test natijalari                              |    ✅    |              ✅              |                 🔸                 | 🔸 (faqat `guardian` ko'rinishdagilar) |    🔸    |
| **To'lovlar**            |                                                    |          |                              |                                    |                                        |          |
| `payment.create`         | To'lov kiritish (naqd/terminal)                    |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `payment.submit`         | O'tkazma chekini yuborish                          |    —     |              —               |                 ❌                 |                   🔸                   |    —     |
| `payment.review`         | Chekni tasdiqlash/rad etish                        |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `payment.reverse`        | Storno                                             |    ✅    |    🟡 shu kun / ⬆️ keyin     |                 ❌                 |                   ❌                   |    ❌    |
| `payment.refund`         | Pulni qaytarish                                    |    ✅    |              ⬆️              |                 ❌                 |                   ❌                   |    ❌    |
| `discount.grant`         | Chegirma                                           |    ✅    | 🟡 ≤ limit / ⬆️ undan yuqori |                 ❌                 |                   ❌                   |    ❌    |
| `penalty.waive`          | Jarimani bekor qilish                              |    ✅    |          ✅ (sabab)          |                 ❌                 |                   ❌                   |    ❌    |
| `debt.write_off`         | Qarzni hisobdan chiqarish (BR-39) ⚠️               |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |
| `billing.view`           | Qarz, balans, to'lovlar tarixi                     |    ✅    |              ✅              |                 ❌                 |                   🔸                   |    ❌    |
| `cash.close`             | Kassa kunlik yopish (sahifasi yoʻq, T-625)         |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| **Moliya va oylik**      |                                                    |          |                              |                                    |                                        |          |
| `expense.manage`         | Xarajatlar                                         |    ✅    |              D               |                 ❌                 |                   ❌                   |    ❌    |
| `finance.view`           | P&L, tushum hisobotlari                            |    ✅    |              D               |                 ❌                 |                   ❌                   |    ❌    |
| `payroll.manage`         | Ustoz shartnomasi, oylik hisob, tasdiqlash         |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |
| `payroll.view_own`       | O'z oyligini ko'rish                               |    —     |              —               |                 ✅                 |                   —                    |    —     |
| **Aloqa**                |                                                    |          |                              |                                    |                                        |          |
| `announcement.send`      | Ommaviy e'lon                                      |    ✅    |              ✅              | 🔸 (faqat `main`, o'z guruhlariga) |                   ❌                   |    ❌    |
| `ticket.handle`          | Murojaatlar (ishlatilmaydi, T-625)                 |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `ticket.create`          | Murojaat yuborish (ishlatilmaydi, T-625)           |    —     |              —               |                 —                  |                   ✅                   |    —     |
| `chat.handle`            | Xabarlar: hamma suhbatga javob (ADR 0012)          |    ✅    |              ✅              |                 ❌                 |                   ❌                   |    ❌    |
| `chat.handle_own`        | Xabarlar: oʻz guruhlari oʻquvchi/ota-onasi         |    —     |              —               |                 🔸                 |                   —                    |    —     |
| `chat.write`             | Markazga/ustozga yozish (oʻz yozishmasi)           |    —     |              —               |                 —                  |                   ✅                   |    ✅    |
| **Statistika**           |                                                    |          |                              |                                    |                                        |          |
| `stats.operational`      | Davomat/natija statistikasi                        |    ✅    |              ✅              |                 🔸                 |                   🔸                   |    ❌    |
| `approval.decide`        | Tasdiqlash so'rovlarini hal qilish                 |    ✅    |              ❌              |                 ❌                 |                   ❌                   |    ❌    |

**Delegatsiya qilinmaydi (hech qachon Admin'ga berilmaydi):** `staff.*`, `settings.manage`, `audit.view`, `payroll.manage`, `approval.decide`, `payment.refund`, `student.delete` (Q-124 — qaytarib bo'lmaydigan amal), `debt.write_off` (Q-126 — pul tushmagan holda qarzni yopadi).

**Override qoidasi (`user_permission_overrides`):** `granted = true` — faqat `DELEGABLE_PERMISSIONS` (`expense.manage`, `finance.view`) va faqat Admin'ga; `granted = false` — rolning istalgan standart ruxsatini shu foydalanuvchidan olib qo'yish (cheklash). O'zgarish → `permissions_version + 1`.

**Mini App «Ruxsatlar» sahifasi (T-620):** ruxsatlar maʼnosi boʻyicha almashtirgichlarga guruhlangan (roʻyxat — `apps/miniapp/src/data/permission-groups.ts`, har ruxsat aynan bittasida). `cash.close` va `ticket.*` bu sahifada koʻrsatilmaydi (T-625; katalog va matritsada qoladi). Faqat **tegilgan** almashtirgichning ruxsatlari «Saqlash» bilan oʻzgaradi; bir qismi yoqilgani shunday koʻrsatiladi va tegilmasa oʻz holicha qoladi. Web panelda har ruxsat alohida.

**Yordamchi ustoz (`assistant`):** `attendance.mark`, `grade.write` (izohsiz), `group.view`, `student.view`, `test.manage` (oʻzi biriktirilgan guruhlar, T-535). `announcement.send`, izoh yozish — faqat `main` (Q-62).

## 5. Tasdiqlash so'rovlari (approval requests)

| Amal                                               | Kim so'raydi | Kim hal qiladi | Muddat                         |
| -------------------------------------------------- | ------------ | -------------- | ------------------------------ |
| Chegirma > Admin limiti                            | Admin        | Director       | 48 soat, keyin avtomatik bekor |
| Storno (kiritilgan kundan keyin)                   | Admin        | Director       | 48 soat                        |
| Refund                                             | Admin        | Director       | 48 soat                        |
| O'tgan oy davomatini o'zgartirish (hisob yopilgan) | Admin        | Director       | 48 soat                        |

So'rovni shu amalning o'z ruxsati ochadi (T-635): chegirma — `discount.grant`, storno — `payment.reverse`, refund — `payment.create`, davomat — `attendance.edit_past`. Qarz eslatmasi yuborish — `billing.view` bilan birga `payment.create`.

Oqim: so'rov (sabab majburiy) → Director'ga bot xabari inline tugmalar bilan → qaror → amal bajariladi (yoki rad) → so'rovchiga natija. Hammasi audit'da. Jadval: `approval_requests` (type, payload, requested_by, status, decided_by, decided_at, reason).

## 6. Policy qoidalari (vaqt va holatga bog'liq)

| Policy                | Qoida                                                                                                                                                                                                               | Manba |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `canEditAttendance`   | Ustoz: dars kuni + 3 kun, dars oyi ichida; Admin/Director — istalgan payt; kelajak dars yo'q                                                                                                                        | BR-30 |
| `canWriteGrade`       | Muddat yo'q (T-537); ustoz — faqat hali bo'lmagan darsga yo'q                                                                                                                                                       | BR-37 |
| `canReversePayment`   | Admin: to'lov shu kuni kiritilgan bo'lsa                                                                                                                                                                            | BR-16 |
| `canGrantDiscount`    | Admin: `percent ≤ settings.adminDiscountLimit`                                                                                                                                                                      | BR-18 |
| `canEditPayroll`      | Faqat `DRAFT` holatda                                                                                                                                                                                               | BR-27 |
| `canReviewSubmission` | Holat `pending_review` va boshqa Admin hozir ochib turmagan (yumshoq lock 5 daq: `review_locked_by/until`); qaror `UPDATE ... WHERE status = 'pending_review'` bilan — 0 qator bo'lsa "allaqachon ko'rilgan" xatosi | BR-13 |

Policy'lar `packages/domain/policies`da — sof funksiyalar, har biri unit test bilan.

## 7. Kanal × rol (qaysi rol qayerda ishlaydi)

| Rol      | Bot                                                              | Mini App                                           | Web panel             |
| -------- | ---------------------------------------------------------------- | -------------------------------------------------- | --------------------- |
| Director | Xabarlar, tasdiqlash so'rovlari (inline tugmalar), kunlik xulosa | **Asosiy ish joyi** (ADR 0008): barcha bo'limlar   | Yopilmoqda (ADR 0008) |
| Admin    | Yangi chek va yozishma xabarlari                                 | **Asosiy ish joyi**: xodim rejimi                  | Yopilmoqda (ADR 0008) |
| Ustoz    | Eslatmalar; Excel faylni botga yuborish → import                 | **Asosiy va yagona ish joyi** (Q-60)               | —                     |
| Ota-ona  | Xabarlar, ro'yxatdan o'tish, chek rasmini yuborish               | Farzand profili, baholar, to'lovlar, chek yuborish | —                     |
| Oʻquvchi | Telefon raqamni ulashib bogʻlanish                               | Oʻquvchi paneli: bugun, jadval, natijalar, profil  | —                     |
