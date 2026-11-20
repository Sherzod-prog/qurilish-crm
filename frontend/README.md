# Qurilish CRM/ERP — Frontend

Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · Tailwind CSS 4 · shadcn/ui (Base UI) ·
TanStack Query 5 · Zustand 5 · dnd-kit · Recharts.

## Ishga tushirish

Backend `http://localhost:3000` da ishlayotgan bo‘lishi kerak (`../backend/README.md`).

```bash
cd frontend
npm install
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:3000/api
npm run dev                     # http://localhost:3001
```

Production: `npm run build && npm start` (3001-port). Docker: ildiz papkada `docker compose up -d --build`.

Demo loginlar: `director`, `saleshead`, `manager1`, `cashier`, `warehouse`, `foreman` — parol `Demo12345`;
SuperAdmin: `admin` / `Admin12345`.

## Tuzilma

```
src/
  app/
    login/                 kirish sahifasi
    (app)/                 himoyalangan qism (sidebar + topbar, rol bo'yicha menyu)
      dashboard/           CEO dashboard / SuperAdmin xolding paneli
      projects/            obyektlar; [id] — interaktiv shaxmatka + xonadon paneli (bron, kalkulyator, shartnoma)
      leads/               Kanban (drag-and-drop), lid kartochkasi, vazifalar, CSV import
      clients/ bookings/ contracts/[id]   mijozlar, bronlar, shartnoma (grafik, to'lov, .docx)
      finance/             kassa schetlari, kirim/chiqim, o'tkazma, moddalar; debtors/ — qarzdorlar va grafiklar
      warehouse/           qoldiqlar, kirim-chiqim, prorab zayavkalari, smeta (reja/fakt), akt-sverka
      construction/        pudratchilar, Forma-2 aktlari va to'lovlar
      companies/ users/ audit/ settings/
  components/              umumiy UI (jadval, forma, dialoglar, kalkulyator, grafik)
  lib/                     api klient (JWT + avtomatik refresh), auth store, formatlash, rollar/menyu
```

## Muhim qarorlar

- **Sessiya va instant navigatsiya**: sessiya `localStorage` da (zustand `persist`, `skipHydration: true`).
  Sahifalar serverda ham chiziladi (skeletonlar bilan statik qobiq), sessiya esa gidratsiyadan so‘ng `AuthHydrator`
  (`useLayoutEffect`) orqali tiklanadi; `useAuthReady()` tayyor bo‘lmaguncha so‘rovlar yuborilmaydi.
  `use(browser())` ishlatilmaydi — layout'da u Next 16 dev rejimidagi instant-navigation tekshiruvida xato beradi.
- **Token yangilash**: 401 kelsa bitta umumiy `refresh` so‘rovi yuboriladi, so‘ng asl so‘rov takrorlanadi.
- **SuperAdmin**: yuqoridagi tanlagich orqali kompaniya tanlanadi → barcha so‘rovlarga `x-company-id` qo‘shiladi.
- **Shaxmatka** har 10 soniyada yangilanadi — boshqa menejer bron qilsa, xonadon tezda sariq bo‘ladi.
- **Kalkulyator** grafikni backend (`/contracts/calculate`) orqali hisoblaydi — ekrandagi va shartnomadagi summalar bir xil.
- **Ranglar**: tokenlar `globals.css` da (yorug‘/qorong‘i rejim). Grafik seriyalari dataviz validatoridan o‘tgan.
