# Qurilish CRM va ERP Tizimini Qurish Bo'yicha Texnologik Yo'l Xaritasi (Roadmap)

Qurilish sohasi (Developerlar va Xoldinglar) uchun mo'ljallangan ushbu tizim yuqori xavfsizlik, tranzaksiyalar aniqligi va tezkor ishlashni talab qiladi. Shuning uchun loyiha zamonaviy, kengayishga moyil (scalable) mikroservis yoki kuchli monolit arxitektura asosida quriladi.

---

## 1. TEXNOLOGIYALAR STEKI (Tech Stack)

### 🔹 Backend (Server va Logika)
* **Framework:** **NestJS** (Node.js asosida) — Enterprise darajadagi loyihalar uchun eng ma'qul arxitekturani taqdim etadi, kodni modullarga bo'lish oson (Sotuv, Kassa, Ombor modullari alohida ishlaydi).
* **Til:** TypeScript (qat'iy tiplar xatoliklarni 80% gacha kamaytiradi).
* **ORM (Baza bilan ishlash):** **Prisma ORM** yoki TypeORM. (Prisma qulayroq va tezroq yoziladi).
* **Ma'lumotlar bazasi:** **PostgreSQL** — Kassa hisob-kitoblari va moliyaviy tranzaksiyalar uchun eng xavfsiz relyatsion baza.
* **Kesh va Navbatlar (Queues):** **Redis** — Telegramga svodka yuborish, SMS yuborish kabi og'ir jarayonlarni fonga (background job) o'tkazish uchun.

### 🔹 Frontend (Foydalanuvchi interfeysi)
* **Framework:** **Next.js** (React) — Tizim tez ishlashi, routing qulayligi va SEO kerak bo'lsa SSR (Server-Side Rendering) uchun.
* **UI Kutubxona:** **Tailwind CSS** + **Shadcn UI** yoki **MUI** (Murakkab jadvallar, dropdown va interaktiv shaxmatka dizaynlari uchun tayyor zamonaviy komponentlar).
* **Holatni boshqarish (State Management):** **Zustand** (yoki Redux Toolkit) — Kassa qoldiqlari va shaxmatka holatini global boshqarish uchun.
* **API bilan ishlash:** **React Query (TanStack Query)** — Ma'lumotlarni keshda saqlash va tezkor yangilash uchun (masalan, kimdir uyni bron qilsa, boshqa menejerda ham darhol sariq bo'lib o'zgarishi uchun).

### 🔹 DevOps va Integratsiyalar
* **Infratuzilma:** Docker va Docker Compose (Backend, DB va Frontend'ni bitta konteynerga o'rab, xatosiz serverga yuklash uchun).
* **Xosting/Server:** Ubuntu VPS (DigitalOcean, Hetzner yoki mahalliy Uzinfocom).
* **Hujjat generatsiyasi:** **docxtemplater** (Node.js) — Mijoz ma'lumotlarini tayyor Word shablonga qo'yib, PDF/Docx qilib berish uchun.
* **Bildirishnomalar:** Telegraf (Telegram Bot uchun), Eskiz.uz / PlayMobile (SMS yuborish API).

---

## 2. QADAMMA-QADAM QURISH BOSQICHLARI (Step-by-Step)

### 1-Bosqich: Arxitektura va Ma'lumotlar Bazasini Loyihalash (1-hafta)
Barcha ishlarning asosi — to'g'ri chizilgan ma'lumotlar bazasi.
1. **Prisma Schema yozish:** Kompaniyalar (Tenants), Loyihalar, Bloklar, Qavatlar, Xonadonlar, Mijozlar, Shartnomalar, Tranzaksiyalar va Ombor jadvallarini bir-biriga bog'lash (Relations).
2. **Rol va Huquqlar (RBAC):** SuperAdmin, Direktor, Sotuvchi, Kassir va Omborchi uchun ruxsatlar matritsasini ishlab chiqish.
3. **Loyihani initsializatsiya qilish:** GitHub yoki GitLab'da repozitoriya ochish, loyiha papkalarini (`/frontend`, `/backend`) yaratish.

### 2-Bosqich: Backend Asoslari va "Shaxmatka" (2-3 haftalar)
Dastlabki backend mantiqini yo'lga qo'yish.
1. **Autentifikatsiya (Auth):** JWT (JSON Web Token) orqali tizimga xavfsiz kirish tizimini qilish.
2. **Obyektlar API:** Turar-joylarni, qavatlarni va xonadonlarni bazaga qo'shish, ro'yxatini olish (GET, POST, PATCH).
3. **Lidlar va Sotuv API:** Mijoz kiritish, xonadonni bron qilish yoki sotib olish jarayoni (Statuslarni o'zgartirish).
4. **Shartnoma Generatsiyasi API:** Frontend'dan kelgan ma'lumotlarni qabul qilib, serverda `.docx` fayl yasab, yuklash havolasini (URL) qaytaruvchi endpoint yozish.

### 3-Bosqich: Frontend Asoslari va UI (3-4 haftalar)
Foydalanuvchi oynalarini yaratish va Backend'ga ulash.
1. **Layout va Menyu:** Sidebar, Navbar va routing tizimini (Next.js App Router) qurish.
2. **Interaktiv Shaxmatka:** Xonadonlarni qavatma-qavat chizuvchi komponentni yaratish (React Query orqali backend'dan holatni real-vaqtda olish).
3. **Rassrochka Kalkulyatori:** UI da boshlang'ich to'lov va oylarni kiritganda, grafikni hisoblab beruvchi React funksiyalarini yozish.
4. **Lidlar Kanban Doskasi:** Drag-and-drop (sadrab o'tkazish) imkoniyatiga ega CRM voronkasini ulash.

### 4-Bosqich: Moliya, Kassa va Ombor Modullari (5-6 haftalar)
Tizimning eng mas'uliyatli qismi — tranzaksiyalar va hisob-kitob.
1. **Tranzaksiyalar Logikasi (Backend):** Kassaga kirim yoki chiqim qilinganda DB da tranzaksiyani (ACID principles asosida) xavfsiz saqlash.
2. **Rassrochka Nazorati:** Mijozning oylik to'lov grafiki bilan haqiqiy to'lagan summasini solishtiruvchi va "qarz", "to'langan" statuslarini hisoblovchi xizmat (Service) yozish.
3. **Cron Jobs (Avtomatlashtirish):** Har kuni soat 00:00 da ishlab, kimning to'lov muddati ertaga kelishini tekshirib, Eskiz.uz SMS API orqali avtomatik SMS yuboruvchi NestJS Cron vazifasini yozish.
4. **Ombor UI/API:** Materiallar kirim-chiqimi va prorablar zayavkasini tasdiqlash sahifalarini ulash.

### 5-Bosqich: Rahbar Boti va Dashboard (7-hafta)
Tizimni tahliliy vizualizatsiya qilish va qulaylashtirish.
1. **CEO Dashboard:** Next.js da Recharts yoki Chart.js yordamida oylik tushumlar, chiqimlar va sotuv foizlarini chizish.
2. **Telegram Bot Integratsiyasi:** NestJS da Telegraf kutubxonasini o'rnatish.
3. Har kuni soat 20:00 da bazadan jami summalarni yig'ib, chiroyli matn formatida faqat rahbarning Telegram ID'siga yuborish logikasini sozlash.

### 6-Bosqich: Testlash va Serverga Joylash (Deployment) (8-hafta)
Loyihani haqiqiy muhitga ko'tarish.
1. **Dockerizatsiya:** Backend (`Dockerfile`), Frontend (`Dockerfile`) va PostgreSQL uchun umumiy `docker-compose.yml` faylini yozish.
2. **VPS Server sozlashi:** Ubuntu server sotib olish, Nginx o'rnatish, domen ulash va SSL sertifikat (HTTPS) o'rnatish.
3. **CI/CD Pipeline (ixtiyoriy):** GitHub Actions orqali kodni "Push" qilganingizda, serverda avtomatik yangilanadigan jarayonni yo'lga qo'yish.
4. **Mijozga topshirish va O'qitish:** Xodimlarni tizimdan qanday foydalanishga o'rgatish (Vnedreniye).