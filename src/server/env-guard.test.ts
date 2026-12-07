import { describe, expect, it } from "vitest";
import { assertProductionEnv, productionEnvProblems } from "./env-guard";

const SAFE = {
  NODE_ENV: "production",
  AUTH_SECRET: "q3Jx9vT2mWc8LrPz4Ye7NbKd1HsGf6Ua0oViXtRw5E=",
  FIELD_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
  REDIS_URL: "redis://cache:6379",
  DATABASE_URL: "postgresql://app_user:x@db:5432/petcare",
};

describe("productionEnvProblems", () => {
  it("ค่าที่ปลอดภัยไม่มีปัญหา", () => {
    expect(productionEnvProblems(SAFE)).toEqual([]);
  });

  it("จับค่า AUTH_SECRET ตัวอย่างจาก .env.example", () => {
    const problems = productionEnvProblems({
      ...SAFE,
      AUTH_SECRET: "dev-only-change-me-use-openssl-rand-base64-32",
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("AUTH_SECRET");
  });

  it("จับคีย์เข้ารหัสที่ไม่ใช่ 32 ไบต์, ไม่มี Redis, ใช้ role migrator และเปิด DEV_TENANT_SLUG", () => {
    const problems = productionEnvProblems({
      ...SAFE,
      FIELD_ENCRYPTION_KEY: "",
      REDIS_URL: undefined,
      DATABASE_URL: "postgresql://app_migrator:x@db:5432/petcare",
      DEV_TENANT_SLUG: "demo",
    });
    expect(problems.map((p) => p.split(" ")[0])).toEqual([
      "FIELD_ENCRYPTION_KEY",
      "REDIS_URL",
      "DATABASE_URL",
      "DEV_TENANT_SLUG",
    ]);
  });
});

describe("assertProductionEnv", () => {
  it("นอก production ไม่ตรวจ", () => {
    expect(() => assertProductionEnv({ NODE_ENV: "development" })).not.toThrow();
  });

  it("production ที่ค่าไม่ปลอดภัยต้องหยุดเริ่มระบบ", () => {
    expect(() => assertProductionEnv({ ...SAFE, AUTH_SECRET: "short" })).toThrow(/AUTH_SECRET/);
  });
});
