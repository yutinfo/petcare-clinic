import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@prisma/client";

/**
 * Prisma 7 ต้องเชื่อมฐานข้อมูลผ่าน driver adapter — URL ไม่อยู่ใน schema แล้ว
 * ทุกที่ที่สร้าง PrismaClient (แอป, migrator, seed, เทส) ต้องผ่านฟังก์ชันนี้
 * เพื่อให้เลือก role ของฐานข้อมูลได้ชัดเจนจาก URL ที่ส่งเข้ามา
 */
export function createPrismaClient(
  url: string | undefined,
  log: Prisma.LogLevel[] = ["error"],
): PrismaClient {
  if (!url) {
    throw new Error("ไม่มี URL ฐานข้อมูลสำหรับสร้าง PrismaClient");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }), log });
}
