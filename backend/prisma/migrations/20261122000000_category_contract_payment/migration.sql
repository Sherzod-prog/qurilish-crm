-- AlterTable: xonadon sotuvi moddasi (kirimda mijoz/shartnoma majburiy)
ALTER TABLE "categories" ADD COLUMN "isContractPayment" BOOLEAN NOT NULL DEFAULT false;

-- Mavjud kompaniyalardagi "Xonadon sotuvi" kirim moddasini belgilash
UPDATE "categories"
SET "isContractPayment" = true
WHERE "type" = 'INCOME' AND lower("name") LIKE '%xonadon sotuv%';
