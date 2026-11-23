# Qurilish CRM/ERP — AI ish hisoboti

Ushbu fayl `qurilish_erp.md` va `tz.md` asosida bajarilgan barcha ishlarning umumiy hisoboti.
Oxirgi yangilanish: 23.11.2026.

## Mundarija
1. [Backend](#1-backend)
2. [Frontend](#2-frontend)
3. [Frontend dev xatolarini tuzatish](#3-frontend-dev-xatolarini-tuzatish)
4. [Xonadon sotuvi kirimida mijoz va shartnoma majburiy](#4-xonadon-sotuvi-kirimida-mijoz-va-shartnoma-majburiy)
5. [Sotuv faqat so'mda, dollar kursi sana bo'yicha](#5-sotuv-faqat-somda-dollar-kursi-sana-boyicha)
6. [Migratsiyalar](#6-migratsiyalar)
7. [Test natijalari](#7-test-natijalari)
8. [Ma'lumotlar bazasi bo'yicha eslatmalar](#8-malumotlar-bazasi-boyicha-eslatmalar)
9. [Ochiq masalalar va tavsiyalar](#9-ochiq-masalalar-va-tavsiyalar)

---

## 1. Backend

**Stek:** NestJS 12 (ESM, Vitest) · Prisma 7.10.1 (`prisma-client` generatori, `@prisma/adapter-pg`) · PostgreSQL 18.

> Prisma 8 o'rniga 7.10.1 tanlandi: o'sha paytda Prisma'ning `latest` tegi `8.0.0-rc` (barqaror bo'lmagan reliz) ga ishora qilardi.

**Modullar** (`backend/src/modules`):

| Modul | Vazifasi |
|---|---|
| `auth` | login, refresh token rotatsiyasi, logout, `me`, parol almashtirish |
| `companies` | MChJlar (SuperAdmin), kompaniya + direktor akkaunti |
| `users` | xodimlar va rollar |
| `audit` | barcha POST/PATCH/DELETE harakatlari tarixi |
| `projects` | Loyiha → Blok → Qavat → Xonadon, interaktiv shaxmatka |
| `clients` | mijozlar |
| `leads` | CRM Kanban, vazifalar, Excel import, webhook, menejer KPI |
| `bookings` | bronlar (muddat avtomatik tugaydi) |
| `contracts` | rassrochka kalkulyatori, shartnoma, to'lov grafigi, `.docx` |
| `finance` | kassa/bank schetlari, kirim-chiqim, o'tkazmalar, qarzdorlar, dollar kursi |
| `warehouse` | materiallar, postavshiklar, zayavkalar, smeta, akt-sverka |
| `construction` | pudratchilar/brigadalar, Forma-2 |
| `dashboard` | SuperAdmin va CEO dashboard, Telegram svodka |
| `notifications` | Eskiz.uz SMS, Telegram Bot API |
| `scheduler` | cron: bron muddati, qarz SMS, kechki svodka |

**Asosiy arxitektura qarorlari:**
- **Multi-tenant:** har bir biznes jadvalda `companyId` bor. SuperAdmin kompaniyani `x-company-id` sarlavhasi bilan tanlaydi.
- **RBAC:** JWT guard + `RolesGuard`. Rollar: SUPER_ADMIN, DIRECTOR, SALES_HEAD, SALES_MANAGER, CASHIER, WAREHOUSE, FOREMAN.
- **Kassa ACID:** schet `SELECT … FOR UPDATE` bilan bloklanadi. Balans, tranzaksiya va to'lov grafigi bitta tranzaksiyada yangilanadi, chiqimda balans manfiyga tushmaydi.
- **To'lov taqsimoti:** mijoz to'lovi grafikka FIFO tartibda yoziladi, bekor qilinsa LIFO tartibda qaytariladi.
- **Tranzaksiyalar o'chirilmaydi** — faqat bekor qilinadi.
- **Bron/sotuv poyga holatidan himoyalangan:** xonadon holati shartli `UPDATE … WHERE status = …` bilan o'zgaradi.

**Tekshiruv:** foydalanuvchi bazasiga ulanib migratsiya va seed bajarildi. API smoke test 76/76 o'tdi.

## 2. Frontend

**Stek:** Next.js 16.4 (Turbopack, `cacheComponents`) · React 19.3 · Tailwind 4 · shadcn (Base UI) · TanStack Query 5 · Zustand 5 · dnd-kit · Recharts.

- Port: frontend `3001`, API `3000`.
- Sahifalar: dashboard, loyihalar va shaxmatka, lidlar (Kanban), mijozlar, bronlar, shartnomalar, kassa, qarzdorlar, ombor, qurilish, xodimlar, kompaniyalar, audit, sozlamalar.
- Ildiz papkadagi `docker-compose.yml` postgres, backend va frontendni birga ko'taradi.
- Ishga tushirish bo'yicha yo'riqnomalar: `backend/README.md`, `frontend/README.md`.

## 3. Frontend dev xatolarini tuzatish

Dev rejimida 2 ta xato chiqardi:
1. "An error occurred while attempting to validate instant UI…"
2. "Browser-only rendering was requested by `browser()`"

**Sabab:** layout darajasida `use(browser())` ishlatilgani. U Next'ning instant navigation tekshiruvini buzadi.

**Yechim:**
- Zustand `persist` `skipHydration: true` rejimiga o'tkazildi.
- `AuthHydrator` qo'shildi: `useLayoutEffect` ichida `rehydrate()` chaqiradi.
- `useAuthReady()` (`useSyncExternalStore` asosida) qo'shildi. Auth tayyor bo'lmaguncha `useApi` so'rov yubormaydi.
- `app-shell` har doim kontentni chizadi va login sahifasiga faqat `ready && !user` bo'lganda yo'naltiradi.

**Natija:** 17 sahifada overlay xatosi 0 ta. Tekshiruv ishonchliligini sinash uchun `browser()` vaqtincha qaytarildi — 12 ta xato chiqdi, keyin yana olib tashlandi.

Qo'shimcha tuzatish: omborxona sahifasida rolga bog'liq `defaultValue` ogohlantirish berardi, Tabs boshqariladigan (controlled) holatga o'tkazildi.

## 4. Xonadon sotuvi kirimida mijoz va shartnoma majburiy

**Talab:** kassaga kirimda "Xonadon sotuvi" moddasi tanlansa, mijozni tanlash shart.

**Backend:**
- `Category` modeliga `isContractPayment` belgisi qo'shildi. Migratsiya mavjud "Xonadon sotuvi" moddasini avtomatik belgiladi.
- Shu belgili modda bilan shartnomasiz kirim yuborilsa — 400 xato.
- Shartnoma to'lovi moddasiz kelsa (masalan, shartnoma sahifasidan), u avtomatik "Xonadon sotuvi" moddasiga yoziladi.
- Bu belgini chiqim moddasiga qo'yib bo'lmaydi.

**Frontend:**
- Yangi `finance/transaction-dialog.tsx` yaratildi.
- Kirim jarayoni: modda → mijozni qidirish va tanlash → mijozning faol shartnomasini tanlash.
- Shartnoma tanlangach, uning summasi, to'langan qismi, qoldig'i va to'lov grafigiga havola ko'rinadi.
- Mijozda faol shartnoma bo'lmasa — ogohlantirish chiqadi.
- "Moddalar" oynasida yangi kirim moddasiga "Xonadon sotuvi" belgisini qo'yish mumkin.

## 5. Sotuv faqat so'mda, dollar kursi sana bo'yicha

**Talab:** xonadon sotuvi faqat so'mda bo'lsin, dollar faqat kassa kirim/chiqimlarida ishlatilsin, dollar kursi sana qo'yib belgilansin.

**Sotuv faqat so'mda:**
- `backend/src/common/sale-currency.ts` → `SALE_CURRENCY = UZS`.
- Shartnomalar, kalkulyator va shaxmatka narxlari doim so'mda. Kompaniya sozlamalaridagi valyuta sotuvga ta'sir qilmaydi.
- Shartnoma to'lovi faqat so'm schetiga qabul qilinadi, dollar schetga yuborilsa 400 xato.
- Kirim oynasida "Xonadon sotuvi" tanlansa, faqat so'm schetlari ko'rinadi. Shartnoma sahifasidagi to'lov oynasida ham shunday.
- `CreateTransactionDto` dan qo'lda kiritiladigan `exchangeRate` maydoni olib tashlandi.

**Dollar kursi:**
- Yangi `ExchangeRate` modeli (`exchange_rates` jadvali), har bir kompaniya uchun sanasi unikal: `1 USD = rate so'm`.
- API:

  | So'rov | Vazifasi | Kimga ruxsat |
  |---|---|---|
  | `GET /api/finance/rates` | kurslar ro'yxati | Direktor, Kassir |
  | `GET /api/finance/rates/on?date=YYYY-MM-DD` | shu sanada amal qiluvchi kurs | Direktor, Kassir |
  | `POST /api/finance/rates` `{date, rate}` | kurs kiritish (sana bor bo'lsa — yangilanadi) | Direktor, Kassir |
  | `DELETE /api/finance/rates/:id` | kursni o'chirish | faqat Direktor |

- Kelajakdagi sanaga kurs kiritib bo'lmaydi.
- **Amal qiluvchi kurs:** shu sanadagi kurs, u bo'lmasa undan oldingi eng so'nggisi.
- Har bir dollar kirim/chiqimiga shu kurs avtomatik `exchangeRate` sifatida yoziladi. Kurs umuman bo'lmasa, operatsiya rad etiladi va "kursni kiriting" xabari chiqadi.
- O'tkazma (USD ↔ UZS): kurs kiritilmasa bugungi kurs olinadi.

**Frontend:**
- Kassa sahifasi sarlavhasida bugungi kurs tugmasi bor, u "Dollar kursi" oynasini ochadi (`finance/rates.tsx`).
- Dollar operatsiyasi formasida qo'llanadigan kurs va summaning so'mdagi qiymati ko'rinadi.
- Jadvaldagi dollar qatorlarida kurs va so'mdagi qiymati chiqadi.

## 6. Migratsiyalar

| Migratsiya | Mazmuni | Foydalanuvchi bazasida |
|---|---|---|
| `20261111000000_init` | boshlang'ich sxema | qo'llangan |
| `20261122000000_category_contract_payment` | `categories.isContractPayment` | qo'llangan |
| `20261122100000_exchange_rates` | `exchange_rates` jadvali | qo'llangan |

Ikkala yangi migratsiya qo'lda yozilgan: `migrate diff` shadow DB talab qiladi. Ikkalasi ham faqat qo'shuvchi — mavjud ma'lumot o'chirilmaydi.

## 7. Test natijalari

| Ish | Natija |
|---|---|
| Backend API smoke test | 76/76 |
| Backend unit testlar (Vitest) | 4/4 |
| Frontend dev overlay (17 sahifa) | 0 xato |
| Xonadon sotuvi → mijoz/shartnoma (API + brauzer) | 14/14 |
| So'mda sotuv + dollar kursi (API + brauzer) | 29/29 |

- Backend `tsc` va `build` xatosiz o'tdi. Frontend `tsc`, `eslint` va `next build` xatosiz o'tdi. Brauzer konsolida xato yo'q.
- E2E testlar playwright-core va o'rnatilgan Chrome bilan bajarildi.
- 4- va 5-bo'limlardagi testlar alohida `qurilish_crm_test` bazasida o'tkazildi, test tugagach u o'chirildi.

## 8. Ma'lumotlar bazasi bo'yicha eslatmalar

- **Xato va tuzatish:** 4-bo'limning birinchi tekshiruvi beixtiyor asosiy bazada ishga tushdi va 3 ta test yozuvini yaratdi: 2026-0002 shartnoma, "Karimov Sotuv" mijozi va 50 USD kirim.
  - Ular ID bo'yicha aniq o'chirildi, kassa balansi va xonadon holati qaytarildi.
  - O'sha test vaqtidagi audit jurnali yozuvlari saqlanib qolgan.
  - Shundan beri barcha testlar faqat alohida bazada o'tkaziladi.
- **Shartnomasiz sotuv kirimlari:** 4-bo'limdagi o'zgarishdan oldin kiritilgan 2 ta "Xonadon sotuvi" kirimi shartnomasiz: 5 000 va 15 000 so'm. Ular mijoz grafigiga yozilmagan. Ularni bekor qilib, mijoz va shartnomani tanlab qayta kiritish tavsiya etiladi.
- **Dollar kursi hali kiritilmagan.** Dollar schetida birinchi operatsiyadan oldin Kassa → "Dollar kursi" oynasida kursni kiriting.
- **Xonadon narxlari:** bazadagi 1 m² narxlari 760–840 (dollarda o'ylangan eski demo qiymatlar) va endi so'mda ko'rsatiladi. Ularni so'mda qayta kiritish kerak. `seed.ts` dagi demo narxlar so'mga o'tkazildi (9–10 mln so'm/m²) va boshlang'ich kurs qo'shildi.

## 9. Ochiq masalalar va tavsiyalar

- `backend/tsconfig.build.tsbuildinfo` — build artefakti, `.gitignore` ga qo'shish tavsiya etiladi.
- Kompaniya sozlamalaridagi "Valyuta" maydoni endi faqat sotuvdan tashqari joylarda (masalan, ish aktlari) standart valyuta sifatida ishlatiladi. Kerak bo'lmasa, uni olib tashlash mumkin.
- Hisobotlar (dashboard, kassa yig'indilari) hozircha valyutalar bo'yicha alohida ko'rsatiladi. Dollar operatsiyalarida kurs saqlanayotgani uchun keyinchalik umumiy so'mdagi yig'indini qo'shish mumkin.
