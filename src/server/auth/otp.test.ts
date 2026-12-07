import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { issueOwnerOtp, storeOwnerOtp, verifyOwnerOtp } from "./otp";
import { resetRateLimitStoreForTests } from "./rate-limit";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/db/prisma", () => ({
  prisma: { user: { findUnique: vi.fn().mockResolvedValue({ status: "ACTIVE" }) } },
}));

beforeEach(() => {
  vi.stubEnv("REDIS_URL", undefined);
  vi.stubEnv("OTP_DEV_ECHO", undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  resetRateLimitStoreForTests();
});

it("production ไม่บอกว่าส่ง OTP สำเร็จและไม่คืนรหัส", async () => {
  vi.stubEnv("NODE_ENV", "production");
  // แยกเงื่อนไขการคืนรหัสออกจาก Redis ที่ทดสอบแยกใน rate-limit.test.ts
  vi.stubEnv("REDIS_URL", "redis://unused");
  const rateLimit = await import("./rate-limit");
  const consume = vi.spyOn(rateLimit, "consumeAuthRateLimit").mockResolvedValue(true);
  try {
    const res = await issueOwnerOtp("0812345678");
    expect(res.ok).toBe(false);
    expect(res).not.toHaveProperty("devOtp");
    if (!res.ok) expect(res.message).toMatch(/ยังไม่พร้อม/);
  } finally {
    consume.mockRestore();
  }
});

it("test เปิดรับรหัส OTP ได้เมื่อกำหนด OTP_DEV_ECHO", async () => {
  vi.stubEnv("NODE_ENV", "test");
  expect(await issueOwnerOtp("0812345678")).not.toHaveProperty("devOtp");
  vi.stubEnv("OTP_DEV_ECHO", "1");
  const result = await issueOwnerOtp("0812345678");
  expect(result).toMatchObject({ ok: true, devOtp: expect.stringMatching(/^\d{6}$/) });
});

it("OTP เดียวกันใช้สำเร็จได้เพียงครั้งเดียวเมื่อยืนยันพร้อมกัน", async () => {
  const phone = "0811111111";
  await storeOwnerOtp(phone, "012345");
  const results = await Promise.all([
    verifyOwnerOtp(phone, "012345", "192.0.2.1"),
    verifyOwnerOtp(phone, "012345", "192.0.2.2"),
  ]);
  expect(results.filter(Boolean)).toHaveLength(1);
});

it("การกรอกรหัสผิดใช้รหัสเดิมหมดและต้องขอรหัสใหม่", async () => {
  const phone = "0822222222";
  await storeOwnerOtp(phone, "123456");
  expect(await verifyOwnerOtp(phone, "123457", "192.0.2.1")).toBe(false);
  expect(await verifyOwnerOtp(phone, "123456", "192.0.2.1")).toBe(false);
});