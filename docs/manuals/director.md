# Direktor uchun yoʻriqnoma

> Kimga: markaz Direktori. Shakl: "Qanday qilaman?" — savol va qadamlar. Tugma va menyu nomlari
> ekrandagi bilan bir xil. Yangilangan: 2026-11-16 (T-506, T-121, T-122).

Tizim uch joyda ishlaydi:

| Qayerda                          | Nima uchun                                                           |
| -------------------------------- | -------------------------------------------------------------------- |
| **Web panel** (kompyuter)        | Hamma narsa: oʻquvchilar, guruhlar, toʻlovlar, xodimlar, hisobotlar  |
| **Mini App** (Telegram, telefon) | Tezkor ish: bugungi koʻrsatkichlar, chek navbati, soʻrovlar, qidiruv |
| **Bot** (Telegram chat)          | Xabarlar: kirishni tasdiqlash, soʻrovlar, ogohlantirishlar           |

Web panel manzili: **https://app.legendary-academy.uz**

---

## 1. Kirish

### Web panelga qanday kiraman?

Parol ham, kod ham yoʻq — tasdiq Telegramdagi telefon raqamingiz orqali.

**Mini App orqali (eng oson):**

1. Telegramda markaz botini oching → pastdagi **menyu tugmasi** bilan Mini App'ni oching.
2. **«Bugun»** ekrani pastidagi koʻk **«Boshqaruv panelini ochish»** tugmasini bosing.
3. Panel brauzerda ochiladi — tayyor.

Havola bir martalik va 60 soniya amal qiladi: har safar tugmani qayta bosing, havolani
birovga yubormang.

**Kompyuterda:** https://app.legendary-academy.uz → telefon raqam → **«Telegram orqali kirish»** →
botdagi **«✅ Tasdiqlash»**.

### Kira olmayapman — nima qilay?

| Holat                         | Yechim                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| Botdan xabar kelmadi          | Botni oching → **Start** → **«Telefon raqamni ulashish»** → kirish sahifasida qayta urining. |
| «Boshqa profilga ulangan»     | Xodim kartasi → **«Telegramni uzish»**, soʻng raqamni botda qayta ulashing.                  |
| Bot raqamni tanimadi          | Telegramdagi raqam **Xodimlar**dagi raqam bilan bir xil boʻlishi kerak.                      |
| Direktor Telegramini yoʻqotdi | Texnik masʼul serverda `director:relink` buyrugʻini bajaradi (runbook: xodimlar).            |

### Telegramni qanday ulayman?

Markaz botini oching → **Start** → **«Telefon raqamni ulashish»**.

### Boshqa qurilmalardan chiqish

Menyu → **Mening sessiyalarim** → kerakli qurilmada **«Chiqish»** yoki
**«Barcha qurilmalardan chiqish»**.

---

## 2. Xodimlar

### Administrator yoki ustoz qanday qoʻshaman?

1. Menyu → **Xodimlar** → **«Xodim qoʻshish»**.
2. **F.I.Sh**, **Telefon raqam** (Telegramdagi raqami), **Rol** (Admin yoki Ustoz) → **«Qoʻshish»**.
3. Xodim Telegramda markaz botini ochadi → **Start** → **«Telefon raqamni ulashish»**. Shu bilan
   kirdi: parol va kod yoʻq. Yoningizda boʻlsa, xodim kartasidagi **QR**ni telefon kamerasi bilan
   skanerlaydi — bot oʻzi ochiladi.

Xodim telefonini yoki Telegramini almashtirsa: xodim kartasi → **«Telegramni uzish»**.

### Oʻzim ham dars bersam?

Menyu → **Xodimlar** → oʻzingizni tanlang → **«Ustoz rolini qoʻshish»**. Keyin oʻzingizni
guruhga ustoz qilib biriktiring (4-boʻlim). Mini App ochilganda **Direktor** yoki **Ustoz**
rejimini tanlaysiz; rejimlar aralashmaydi. Almashtirish: Mini App yuqorisidagi **⋮ → Sozlamalar →
Faol rol**.

### Xodim ishdan ketsa?

Xodim kartasi → **«Bloklash»**. Barcha qurilmalardagi sessiyalari darhol yopiladi.
Qaytarish — **«Blokdan chiqarish»**. Rolni olish — **«… rolini olish»**.

---

## 3. Kurslar va xonalar

Menyu → **Kurslar va xonalar** → **«Yangi kurs»** (nomi, oylik narx, dars davomiyligi) yoki
**«Yangi xona»** (raqami, sigʻimi). Keraksiz kurs — arxivlanadi (yangi guruhlarda chiqmaydi).

---

## 4. Guruhlar

### Yangi guruh

Menyu → **Guruhlar** → **«+ Yangi»** → kurs, xona, kunlar va vaqt (**«Boshqa vaqt qoʻshish»**
— turli vaqtlar boʻlsa) → **«Guruh yaratish»**. Xona band boʻlsa — "Toʻqnashuv" ogohlantirishi
chiqadi.

### Ustoz biriktirish

Guruh → **Sozlash** → **«Ustoz biriktirish»** → ustoz, **Vazifasi** (Asosiy / Yordamchi),
**Qaysi sanadan**. Yangi asosiy ustoz qoʻyilsa, eskisi oʻzi yakunlanadi.

### Jadvalni oʻzgartirish

Guruh → **Sozlash** → **«Jadvalni almashtirish»** → **Qaysi sanadan**. Oʻtgan darslar oʻzgarmaydi.

### Bayram kunlari

Menyu → **Sozlamalar** → **Bayramlar** → sana, nom → **«Qoʻshish»**. Bu kunlardagi darslar
avtomatik bekor boʻladi.

---

## 5. Oʻquvchilar

### Yangi oʻquvchi va guruhga yozish

1. Menyu → **Oʻquvchilar** → **«Yangi oʻquvchi»** → maʼlumotlar (ota-onani keyin ham qoʻshish
   mumkin) → **«Qoʻshish»**. Guruh tanlansa, **titul kodi** oʻzi chiqadi: tegilmasa shu qoladi,
   xohlasangiz oʻzgartirasiz. Keyin ham oʻquvchi kartasida koʻrinadi va oʻzgaradi.
2. Oʻquvchi kartasi → **«Guruhga yozish»** → guruh, **Qaysi sanadan** → **«Yozish»**.
3. Kelgan sana shu oyning oʻrtasi boʻlsa, «Dekabr uchun qancha toʻlaydi?» deb soʻraladi: **«Toʻliq
   oy»** (butun narx) yoki **«Qolgan darslar»** (oy oxirigacha qolgan darslar puli). Keyingi oydan —
   har oy toʻliq narx.

### QR va havola

Oʻquvchi qoʻshilgan zahoti **QR** chiqadi: **«Oʻzi uchun»** yoki **«Ota-onasi uchun»**. Yoningizda
boʻlsa — telefon kamerasini tutadi, uzoqda boʻlsa — **«Yuborish»** yoki **«Nusxa olish»**. QR bosilsa
kattalashadi. Keyin ham kerak boʻlsa: oʻquvchi kartasi → **«Taklif»**.

- Raqami bazadagiga mos boʻlsa — oʻzi ulanadi. Boshqa boʻlsa — soʻrovi sizga keladi, bitta bosib
  tasdiqlaysiz.
- Butun guruhga bitta QR: guruh → **«Taklif va QR»**. Shu yerdan chop etiladi: varaq bot chatingizga keladi.
- Havola 7 kun ishlaydi. Guruh havolasi begona qoʻlga tushsa — **«Havolani almashtirish»** yoki
  **«Havolani oʻchirish»**: eskisi shu zahoti ishlamay qoladi.

### Ota-onani botga ulash

Kartada **«Ota-ona qoʻshish»** — telefon raqami bilan. Ota-ona botda Start bosib, xuddi shu
raqamni ulashsa — avtomatik bogʻlanadi. Raqam mos kelmasa, soʻrov **Bogʻlanish soʻrovlari**
boʻlimiga tushadi — u yerda tasdiqlaysiz yoki rad etasiz.

### Oʻquvchini botga ulash

Oʻquvchi dars jadvali va natijalarini Telegram bot va Mini App orqali koʻradi. Kod kerak emas:

1. Oʻquvchi botda `/start` bosadi, ism-familiyasini yozadi va **«Raqamni ulashish»** tugmasini bosadi.
2. Raqam va ism bazadagiga mos boʻlsa — darhol ulanadi, sizga xabar keladi.
3. Mos kelmasa — soʻrov **«Yangi oʻquvchilar»** roʻyxatiga tushadi: kim ekanini tanlaysiz yoki rad etasiz.

Notoʻgʻri hisob ulanib qolgan boʻlsa: ilovada oʻquvchi kartasi → **«Tahrirlash»** → pastda
**«Telegramdan uzish»**; web panelda — kartadagi **«Oʻquvchining Telegrami»** blokida. Oʻquvchi botga
qaytadan kirib raqamini ulashsa, yana ulanadi. Arxivlanganda Telegram oʻzi uziladi.

### Boshqa guruhga koʻchirish, muzlatish, chiqarish

Oʻquvchi kartasi → guruh qatori:

- **«Boshqa guruhga koʻchirish»** — chegirma saqlanadi.
- **«Muzlatish»** — kamida 14 kun (masalan, kasallik); shu davr darslari keyingi oy hisobidan
  ayriladi.
- **«Guruhdan chiqarish»** — oxirgi kun va sabab bilan.

### Lidlar (qiziqqanlar)

Menyu → **Lidlar** → **«Lid qoʻshish»**. Kelib yozilsa — lid kartasidan **«Guruhga yozish»**.

---

## 6. Toʻlovlar

### Naqd yoki karta toʻlovini kiritish

Menyu → **Toʻlov kiritish** (istalgan sahifadan klaviaturada **Alt+P**) → oʻquvchi, summa, usul →
**«Saqlash va chek chiqarish (Enter)»**.

### Ota-ona oʻtkazma chekini yubordi

Menyu → **Chek navbati** (yoki Mini App → **Navbat**) → rasmni tekshiring → summani toʻgʻrilang
(chekdagi haqiqiy summa) → **Tasdiqlash** yoki **Rad etish** (sabab bilan). Ota-onaga botdan
natija boradi. 24 soatdan oshgan cheklar alohida belgilanadi.

### Qarzdorlar

Menyu → **Qarzdorlar** — muddat boʻyicha (0–7, 8–30, 30+ kun). **«Hozir eslatish»** —
ota-onaga botdan eslatma.

### Chegirma

Oʻquvchi kartasi → **«Chegirma berish»** yoki menyu → **Chegirmalar**. Admin oʻz limitidan
(Sozlamalar → **Admin chegirma limiti**) oshirsa — sizga soʻrov keladi.

### Toʻlovni bekor qilish (storno) yoki pulni qaytarish

Toʻlov sahifasi → **«Storno»** yoki qaytarish. Admin buni qilsa — sizga soʻrov keladi.

### Kunlik kassa

Menyu → **Kassa** → **Sanalgan naqd** ni kiriting → farq boʻlsa, sababini yozing →
**«Kunni yopish»**.

---

## 7. Tasdiqlash soʻrovlari

Admin'ning chegirma, storno, qaytarish yoki davomatni tahrirlash soʻrovlari sizga keladi:
botda xabar + **Mini App → Soʻrovlar** yoki web → **Tasdiqlash soʻrovlari**. Tasdiqlansa, amal
darhol bajariladi. 48 soat javobsiz qolsa — soʻrov oʻzi bekor boʻladi.

---

## 8. Ustozlar oyligi

1. Menyu → **Oyliklar hisobi** → **Hisob oyi** ni tanlang → **«Hisoblash»**.
2. Har ustoz qatori → **«Tafsilot»**: bonus, jarima, **«Avans berish»**.
3. Tekshirgach → **«Tasdiqlash»** (faqat Direktor). Tasdiqlangan hisob qayta hisoblanmaydi.
4. Pul berilgach → **«Toʻlandi deb belgilash»**.

> ⚠️ **Ustoz shartnomasi** (fiks / foiz / aralash / darsbay) web panelda hali kiritib
> boʻlmaydi — texnik masʼulga ayting. Shartnomasiz ustozga oylik hisoblanmaydi.

---

## 9. Hisobotlar va nazorat

| Nima kerak                                  | Qayerda                                      |
| ------------------------------------------- | -------------------------------------------- |
| Bugungi tushum, davomat, navbat (telefonda) | Mini App → **Bugun**                         |
| Oylik koʻrsatkichlar                        | Web → **Bosh sahifa**                        |
| Foyda va zarar                              | **Foyda va zararlar (P&L)**                  |
| Xarajat kiritish                            | **Xarajatlar** → **«Xarajat qoʻshish»**      |
| Davomat, guruhlar, ustozlar tahlili         | **Tahlil va hisobotlar** (Excel eksport bor) |
| Ketib qolishi mumkin boʻlgan oʻquvchilar    | **Prognozlar**                               |
| Kim nimani oʻzgartirgan                     | **Audit**                                    |

---

## 10. Xabarlar

- **Ommaviy eʼlon** (barcha ota-onalar yoki guruhga): **Eʼlonlar** → **«Yangi eʼlon»** →
  **«Yuborish»**.
- **Ota-ona murojaatlari**: **Murojaatlar** → javob yozing → **«Javob yuborish»**.
- **Yetib bormagan xabarlar** (ota-ona botni bloklagan va h.k.): shu nomli boʻlim →
  **«Qayta yuborish»**.

---

## 11. Sozlamalar

Menyu → **Sozlamalar**:

- **Markaz** — nom, telefon, manzil.
- **Toʻlov** — karta raqami va egasi (ota-onalar shunga oʻtkazadi), **Toʻlov muddati**
  (oyning kuni), **Admin chegirma limiti**.
- **Davomat** — kech qolish chegarasi, ustozga eslatma vaqti.
- **Bayramlar**.

---

## Yordam

Yoʻriqnomada yoʻq savol yoki xato boʻlsa — texnik masʼulga: nima qildingiz, qaysi sahifada,
ekrandagi xabar (skrinshot bilan).
