import type { PrismaClient } from "@prisma/client";
import { createPrismaClient } from "./client-factory";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  createPrismaClient(
    process.env.DATABASE_URL,
    process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  );

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
