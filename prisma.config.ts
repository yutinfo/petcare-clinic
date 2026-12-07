import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 ย้าย URL ของ Migrate ออกจาก schema มาไว้ที่นี่
// migrate ต้องใช้ role เจ้าของตาราง (app_migrator) ไม่ใช่ app_user ที่ติด RLS
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL ?? "",
  },
});
