# Qurilish CRM/ERP — Backend

NestJS 12 + Prisma 7 + PostgreSQL 18. Multi-tenant SaaS (bir platformada bir nechta MChJ).

## Ishga tushirish

```bash
cd backend
npm install                 # prisma generate avtomatik ishlaydi
cp .env.example .env        # DATABASE_URL va JWT_ACCESS_SECRET ni to'g'rilang
npm run db:deploy           # migratsiyalarni qo'llash (yoki dev uchun: npm run db:migrate)
npm run db:seed             # SuperAdmin + demo kompaniya
npm run start:dev
```

- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/docs`
- Health: `GET /api/health`

Docker bilan: ildiz papkada `docker compose up -d --build` (Postgres 5433-portda).

### Seed loginlari
| Login | Parol | Rol |
|---|---|---|
| `admin` | `Admin12345` (.env: `SEED_ADMIN_PASSWORD`) | SUPER_ADMIN |
| `director`, `saleshead`, `manager1`, `manager2`, `cashier`, `warehouse`, `foreman` | `Demo12345` | demo kompaniya xodimlari |

## Arxitektura

```
src/
  common/            JWT guard, RBAC (Roles), Tenant konteksti, Audit interceptor, Prisma xato filtri
  prisma/            PrismaService (driver adapter: @prisma/adapter-pg)
  generated/prisma/  Prisma Client (generatsiya qilinadi, gitga kirmaydi)
  modules/
    auth/            login, refresh (rotatsiya), logout, me, parol almashtirish
    companies/       MChJlar (SuperAdmin), kompaniya + direktor akkaunti
    users/           xodimlar va rollar
    audit/           harakatlar tarixi (har bir POST/PATCH/DELETE avtomatik yoziladi)
    projects/        Loyiha (JK) → Blok → Qavat → Xonadon, interaktiv shaxmatka
    clients/         mijozlar
    leads/           CRM Kanban (drag-and-drop), vazifalar, Excel import, webhook, menejer KPI
    bookings/        bronlar (avtomatik muddat tugashi + ogohlantirish)
    contracts/       rassrochka kalkulyatori, shartnoma, to'lov grafigi, .docx generatsiya
    finance/         kassa/bank schetlari, kirim-chiqim (ACID), o'tkazmalar, qarzdorlar, SMS eslatma
    warehouse/       materiallar, postavshiklar, kirim/chiqim, prorab zayavkalari, smeta (reja/fakt), akt-sverka
    construction/    pudratchilar/brigadalar, Forma-2 (bajarilgan ishlar akti)
    dashboard/       SuperAdmin va CEO dashboard, 12 oylik grafik, kunlik Telegram svodka
    notifications/   Eskiz.uz SMS, Telegram Bot API
    scheduler/       Cron: bron muddati, 00:00 qarz/SMS, 20:00 rahbar svodkasi
```

### Multi-tenant
Har bir biznes jadvalda `companyId` bor. Xodim faqat o'z kompaniyasini ko'radi.
SuperAdmin istalgan kompaniya bilan `x-company-id: <uuid>` sarlavhasi orqali ishlaydi
(sarlavhasiz — o'qishda barcha kompaniyalar bo'yicha).

### Rollar (RBAC)
`SUPER_ADMIN` (hammasi) · `DIRECTOR` (o'z kompaniyasi to'liq) · `SALES_HEAD` (lidlar, shaxmatka, narxlar, KPI) ·
`SALES_MANAGER` (faqat o'z lidlari, bron, shartnoma) · `CASHIER` (kassa, grafiklar, qarzdorlar) ·
`WAREHOUSE` (ombor, smeta, zayavkalarni tasdiqlash) · `FOREMAN` (prorab: zayavka, Forma-2).

### Muhim biznes qoidalari
- **Bron/sotuv poyga holatidan himoyalangan**: xonadon statusi shartli `UPDATE ... WHERE status = ...` bilan o'zgaradi.
- **Kassa ACID**: schet `SELECT ... FOR UPDATE` bilan bloklanadi; balans, tranzaksiya va to'lov grafigi bitta tranzaksiyada yangilanadi. Chiqimda balans manfiyga tushmaydi.
- **To'lov taqsimoti**: mijoz to'lovi grafikka FIFO tartibda yoziladi; bekor qilinsa LIFO qaytariladi.
- **Xonadon sotuvi faqat so'mda**: shartnomalar UZS, to'lov faqat UZS schetga. Dollar faqat kassa kirim/chiqimlarida;
  ularga sana bo'yicha belgilangan kurs (`/api/finance/rates`) avtomatik yoziladi.
- **Tranzaksiyalar o'chirilmaydi** — faqat bekor qilinadi (audit uchun).
- **Smeta limiti**: obyektga chiqim smetadan oshsa bloklanadi (direktor `overrideLimit` bilan ruxsat beradi).

### Shartnoma shabloni
`POST /api/contracts/:id/document` → `.docx` yaratadi, `GET` — yuklab oladi.
Standart shablon `storage/templates/default.docx` ga avtomatik yoziladi. Kompaniyaning o'z shabloni:
`storage/templates/<companyId>.docx` (teglar: `{number}`, `{clientName}`, `{totalAmount}`, `{#schedule}{no} {dueDate} {amount}{/schedule}` va h.k. — `src/modules/contracts/contract-document.service.ts` ga qarang).

### Lid webhook (FB/IG Lead Ads, Telegram bot, sayt)
```
POST /api/leads/webhook
x-webhook-secret: <LEAD_WEBHOOK_SECRET>
{ "companyId": "...", "fullName": "...", "phone": "+998...", "source": "FACEBOOK", "externalId": "..." }
```
Lid eng kam yuklangan menejerga avtomatik biriktiriladi.
