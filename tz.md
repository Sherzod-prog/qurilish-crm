# TEXNIK TOPSHIRIQ (ТЕХНИЧЕСКОЕ ЗАДАНИЕ)

**Turar-joy majmualari qurilishi va sotuvini avtomatlashtirish bo'yicha ko'p tarmoqli Web-CRM/ERP tizimi**

---

## 1. Loyihaning maqsadi va Arxitekturasi

Ushbu loyihaning asosiy maqsadi — qurilish kompaniyasining (yoki kompaniyalar guruhining) barcha operatsion, moliyaviy va sotuv jarayonlarini yagona raqamli platformaga birlashtirish.

- **Tizim arxitekturasi (Multi-tenant SaaS):** Tizim bir vaqtning o'zida bir nechta mustaqil kompaniyalarni (MChJlarni) o'z ichiga oladi. Har bir kompaniyaning o'z loyihalari, xodimlari va moliyaviy oqimlari bo'ladi.
- **Platforma turi:** Barcha zamonaviy brauzerlarda ishlovchi, kompyuter va mobil qurilmalarga moslashuvchan (Responsive) Web-ilova.

---

## 2. Foydalanuvchilar Rollari va Ierarxiya

Tizimda ma'lumotlar xavfsizligini ta'minlash va ruxsatlarni (RBAC) boshqarish uchun quyidagi rollar belgilanadi:

1. **SuperAdmin (Tizim egasi/Xolding rahbari):** Barcha kompaniyalar, loyihalar va umumiy tranzaksiyalar statistikasini ko'rish.
2. **Direktor (Kompaniya rahbari):** Faqat o'ziga tegishli kompaniyaning barcha modullarini boshqarish.
3. **Sotuv bo'limi boshlig'i:** Lidlar (potensial mijozlar) taqsimoti, shaxmatka, shartnomalar va menejerlar kpi-sini nazorat qilish.
4. **Sotuv menejeri:** Faqat o'ziga biriktirilgan lidlar bilan ishlash, mijozlarga uylarni bron qilish va shartnoma tuzish.
5. **Kassir / Buxgalter:** Kirim-chiqim kassa amallari, to'lov grafiklari va qarzdorlikni nazorat qilish.
6. **Omborchi / Ta'minotchi:** Smeta asosida materiallarni qabul qilish va prorablarga tarqatish.

---

## 3. Tizimning Asosiy Modullari (Interfeys tuzilmasi)

### 3.1. OPERATSIYALAR VA BOSHQA RUV (SuperAdmin bloki)

- **Boshqaruv paneli (Dashboard):** Jami faol kompaniyalar, loyihalar soni va umumiy moliyaviy holat vidjetlari.
- **Kompaniyalar ro'yxati:** Tizimdagi barcha MChJlar ro'yxati (STIR, Direktor, Valyuta (USD/UZS), Foydalanuvchilar soni, Status).
- **Loyihalar va Obyektlar:** Har bir kompaniya kesimida qurilayotgan turar-joy majmualari (JK) ro'yxati va holati.
- **Ierarxiya va Foydalanuvchilar:** Xodimlarni lavozimlarga biriktirish, parollar berish va tizimga kirish huquqlarini cheklash.
- **Audit (Harakatlar tarixi):** Kim, qachon, qaysi ma'lumotni o'zgartirgani yoki o'chirganligi haqida to'liq xronologiya.

### 3.2. CRM VA LIDLAR (Sotuv voronkasi)

- **Kanban Doska (Sotuv voronkasi):** Potensial mijozlarni (lidlarni) kartochka ko'rinishida boshqarish.
  - _Ustunlar (Statuslar):_ Yangi, Jarayonda (Uchrashuv belgilangan), Qayta qo'ng'iroq, O'ylab ko'radi, Sotilgan, Rad etilgan.
- **Integratsiya va Import:** Facebook/Instagram Lead Ads va Telegram botlardan kelgan so'rovlarni avtomatik "Yangi" ustuniga tushirish. Exceldan lidlarni import qilish.
- **Lid Kartochkasi:** Mijozning F.I.Sh, telefoni, qiziqayotgan obyekt, oxirgi suhbat izohi va keyingi aloqa sanasi (Vazifalar).

### 3.3. SAVDO VA "SHAXMATKA"

- **Interaktiv Shaxmatka:** Binolarning qavatlari, podyezdlari va xonadonlarining vizual to'ri.
  - _Holatlar rangda:_ Bo'sh (Yashil), Bron qilingan (Sariq), Sotilgan (Qizil).
- **Tezkor Kalkulyator va Shartnoma:** Xonadon tanlanganda kvadrat metr va chegirma (skidka) ni hisobga olgan holda bo'lib to'lash (rassrochka) grafigini shakllantirish.
- **Avtomatik Hujjatlar:** Tizim orqali 1 marta bosish bilan mijoz ma'lumotlari to'ldirilgan Word/PDF shartnoma va to'lov grafigini yuklab olish.
- **Bandlar (Bronlar) nazorati:** Bron qilingan muddat tugaganda tizim menejerni ogohlantirishi yoki avtomatik bronni bekor qilishi.

### 3.4. MOLIYA VA KASSA

- **Kassa va Bank:** Naqd pul (USD/UZS) va Bank o'tkazmalari orqali alohida hisob-kitob kitoblari (schetlar).
- **Tranzaksiyalar (Kirim/Chiqim):** Har bir kirim yoki chiqim operatsiyasini aniq obyektga, xarajat moddasiga va xodimga bog'lab yozish.
- **To'lovlar jadvali (Rassrochka):** Mijozlarning oylik to'lov muddatlari.
- **Qarzdorlar monitoringi:** To'lov sanasi o'tib ketgan (prosrochka) mijozlar ro'yxati va ularga SMS eslatmalar yuborish.

### 3.5. QURILISH, SMETA VA OMBOR

- **Smeta:** Har bir obyekt va qavat uchun rejalashtirilgan qurilish materiallari (sement, armatura, g'isht) ro'yxati va chegarasi.
- **Ombor va Ta'minot:** Materiallarning kirimi (postavshiklardan) va obyektlarga chiqimi. Ta'minotchilar bilan "Akt-sverka".
- **Ishlar (Forma-2):** Pudratchilar va brigadalarning bajargan ishlari hajmini kiritish va ularga ish haqi yozish.

---

## 4. Texnik Stek va Xavfsizlik Talablari

- **Frontend:** React.js / Next.js (SPA, Tezkor ishlash, Tailwind CSS dizayn).
- **Backend:** Node.js (NestJS) yoki Python (Django/FastAPI) mikroservis yoki monolit arxitekturasi.
- **Ma'lumotlar bazasi:** PostgreSQL (Relational) + Redis (Kesh va navbatlar uchun).
- **Xavfsizlik:**
  - JWT (JSON Web Tokens) orqali avtorizatsiya.
  - Ma'lumotlar bazasining har kunlik avtomatik zaxira nusxasi (Daily Backup).
  - Barcha HTTP so'rovlar SSL (HTTPS) orqali shifrlanishi.

## 5. Loyiha Doirasiga Kirmaydigan Ishlar (Cheklovlar)

1. Tizim tashqi soliq tizimlari (my.soliq.uz, 1C Buxgalteriya) bilan avtomatik integratsiya qilinmaydi (faqat ichki boshqaruv hisobi).
2. Arxitektura chizmalarini (AutoCAD, 3D renderlar) tizim ichida vizual o'zgartirish funksiyasi mavjud emas.

## 6. Ishlarni Topshirish Bosqichlari

- **1-Bosqich (3-4 hafta):** UI/UX dizayn, SuperAdmin modullari, Kompaniyalar va Foydalanuvchilar ierarxiyasini yaratish.
- **2-Bosqich (3-4 hafta):** CRM Kanban (Lidlar), Obyektlar va Interaktiv Shaxmatka, Shartnoma generatsiyasi modullarini yo'lga qo'yish.
- **3-Bosqich (3-4 hafta):** Moliya (Kassa, Rassrochka), Ombor va Qurilish smetasi hamda Telegram hisobot botini ulash. Loyihani to'liq topshirish.

---

**Buyurtmachi:** **********\_\_\_\_********** | **Ijrochi:** **********\_\_\_\_**********

```eof

### Nimalar o'zgardi va qo'shildi?
1. **Multi-kompaniya arxitekturasi (1-rasm asosida):** Mijoz nafaqat bitta firmaga, balki kelajakda boshqa loyihalarni yoki yordamchi firmalarni ham bitta platformada ko'ra olishi (SuperAdmin paneli) TZ ga kiritildi.
2. **To'liq qonli CRM va Voronka (2-rasm asosida):** Tizimga "Lidlar", "Kanban doska", va potensial mijozlarni *Yangi -> Jarayonda -> Qayta qo'ng'iroq -> Sotilgan* bosqichlaridan o'tkazish logikasi qo'shildi.
3. **Menyular tuzilmasi:** Siz yuborgan rasmdagi yon panellar (Operatsiyalar, Moliya, Savdo, Qurilish) tizim modullari sifatida to'liq aks ettirildi.

Ushbu hujjatni shartnomangizga ilova qilib, imzolashingiz mumkin. Tizimni aynan rasmdagidek chiroyli dizaynda chiqarish bo'yicha React/Next.js da yordam kerak bo'lsa, xabar berasiz!
```
