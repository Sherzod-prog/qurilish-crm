# ---------- Build ----------
FROM node:24-alpine AS build
WORKDIR /app
# prisma.config.ts DATABASE_URL ni talab qiladi; `prisma generate` bazaga ulanmaydi,
# shuning uchun build bosqichida soxta qiymat yetarli (runtime'da compose haqiqiysini beradi)
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build && npm prune --omit=dev

# ---------- Runtime ----------
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/package.json ./package.json
EXPOSE 3000
# Migratsiyalarni qo'llab, serverni ishga tushiradi
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
