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
- Rasch (≥ 15 topshiruvchi) — oxirgi bosqich (T-281).
