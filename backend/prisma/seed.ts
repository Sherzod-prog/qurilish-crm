/**
 * Boshlang'ich ma'lumotlar: SuperAdmin + demo kompaniya (xodimlar, loyiha, blok, xonadonlar,
 * kassa schetlari, moddalar, materiallar). Qayta ishga tushirish xavfsiz (idempotent).
 *
 *   npm run db:seed
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const DEMO_INN = '300000001';

async function main() {
  const adminLogin = (process.env.SEED_ADMIN_LOGIN ?? 'admin').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345';
  const hash = (p: string) => bcrypt.hash(p, 10);

  // ---------- SuperAdmin ----------
  await prisma.user.upsert({
    where: { login: adminLogin },
    update: {},
    create: {
      login: adminLogin,
      fullName: 'Super Admin',
      role: 'SUPER_ADMIN',
      passwordHash: await hash(adminPassword),
    },
  });

  // ---------- Demo kompaniya ----------
  const existing = await prisma.company.findUnique({ where: { inn: DEMO_INN } });
  if (existing) {
    console.log('Demo kompaniya allaqachon mavjud — o‘tkazib yuborildi.');
    return;
  }

  const company = await prisma.company.create({
    data: {
      name: 'Demo Qurilish MChJ',
      inn: DEMO_INN,
      directorName: 'Aliyev Vali',
      phone: '+998901112233',
      address: 'Toshkent sh., Yunusobod tumani',
      currency: 'UZS',
      bookingDays: 3,
    },
  });

  const demoPassword = 'Demo12345';
  const staff = [
    { login: 'director', fullName: 'Aliyev Vali', role: 'DIRECTOR' },
    { login: 'saleshead', fullName: 'Karimova Nodira', role: 'SALES_HEAD' },
    { login: 'manager1', fullName: 'Toshmatov Jasur', role: 'SALES_MANAGER' },
    { login: 'manager2', fullName: 'Rahimova Dilnoza', role: 'SALES_MANAGER' },
    { login: 'cashier', fullName: 'Ergasheva Malika', role: 'CASHIER' },
    { login: 'warehouse', fullName: 'Qodirov Bobur', role: 'WAREHOUSE' },
    { login: 'foreman', fullName: 'Usmonov Sardor', role: 'FOREMAN' },
  ] as const;
  const passwordHash = await hash(demoPassword);
  for (const s of staff) {
    await prisma.user.create({ data: { ...s, companyId: company.id, passwordHash } });
  }

  // ---------- Loyiha -> Blok -> Qavat -> Xonadon ----------
  const project = await prisma.project.create({
    data: {
      companyId: company.id,
      name: 'JK "Yangi Hayot"',
      address: 'Toshkent sh., Yunusobod, 19-kvartal',
      status: 'IN_PROGRESS',
    },
  });

  for (const blockName of ['A', 'B']) {
    const floorsCount = 9;
    const entrances = 2;
    const block = await prisma.block.create({
      data: { projectId: project.id, name: blockName, floorsCount, entrancesCount: entrances },
    });
    await prisma.floor.createMany({
      data: Array.from({ length: floorsCount }, (_, i) => ({ blockId: block.id, number: i + 1 })),
    });
    const floors = await prisma.floor.findMany({ where: { blockId: block.id } });
    const layout = [
      { rooms: 1, area: 42.5 },
      { rooms: 2, area: 61.3 },
      { rooms: 3, area: 84.7 },
      { rooms: 2, area: 58.9 },
    ];
    let num = 1;
    const data = [];
    for (let e = 1; e <= entrances; e++) {
      for (const f of floors.sort((a, b) => a.number - b.number)) {
        for (const l of layout) {
          data.push({
            companyId: company.id,
            projectId: project.id,
            blockId: block.id,
            floorId: f.id,
            entrance: e,
            number: String(num++),
            rooms: l.rooms,
            area: l.area,
            // Narx so'mda (xonadon sotuvi faqat so'mda); yuqori qavatlar biroz qimmatroq
            pricePerM2: 9_000_000 + f.number * 100_000,
          });
        }
      }
    }
    await prisma.apartment.createMany({ data });
  }

  // ---------- Moliya ----------
  await prisma.cashAccount.createMany({
    data: [
      { companyId: company.id, name: 'Asosiy kassa (USD)', type: 'CASH', currency: 'USD' },
      { companyId: company.id, name: 'Asosiy kassa (UZS)', type: 'CASH', currency: 'UZS' },
      { companyId: company.id, name: 'Bank hisob raqami', type: 'BANK', currency: 'UZS' },
    ],
  });
  await prisma.category.createMany({
    data: [
      { companyId: company.id, type: 'INCOME', name: 'Xonadon sotuvi', isContractPayment: true },
      { companyId: company.id, type: 'INCOME', name: 'Boshqa daromad' },
      { companyId: company.id, type: 'EXPENSE', name: 'Qurilish materiallari' },
      { companyId: company.id, type: 'EXPENSE', name: 'Pudratchi / brigada ish haqi' },
      { companyId: company.id, type: 'EXPENSE', name: 'Ish haqi (ofis)' },
      { companyId: company.id, type: 'EXPENSE', name: 'Marketing va reklama' },
      { companyId: company.id, type: 'EXPENSE', name: 'Soliqlar va to‘lovlar' },
      { companyId: company.id, type: 'EXPENSE', name: 'Xo‘jalik xarajatlari' },
    ],
  });

  // Dollar kursi (sana bo'yicha) — USD kassa operatsiyalari uchun
  const today = new Date();
  await prisma.exchangeRate.create({
    data: {
      companyId: company.id,
      date: new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())),
      rate: 12_750,
    },
  });

  // ---------- Ombor ----------
  await prisma.warehouse.create({
    data: { companyId: company.id, projectId: project.id, name: 'Yangi Hayot — obyekt ombori' },
  });
  await prisma.material.createMany({
    data: [
      { companyId: company.id, name: 'Sement M400', unit: 'qop' },
      { companyId: company.id, name: 'Armatura 12mm', unit: 'tonna' },
      { companyId: company.id, name: 'G‘isht', unit: 'dona' },
      { companyId: company.id, name: 'Qum', unit: 'm3' },
      { companyId: company.id, name: 'Shag‘al', unit: 'm3' },
    ],
  });
  await prisma.supplier.create({
    data: { companyId: company.id, name: 'Qizilqumsement AJ', inn: '200000001', phone: '+998712000000' },
  });

  console.log('✅ Seed tayyor');
  console.log(`   SuperAdmin: ${adminLogin} / ${adminPassword}`);
  console.log(`   Demo xodimlar: ${staff.map((s) => s.login).join(', ')} / ${demoPassword}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
