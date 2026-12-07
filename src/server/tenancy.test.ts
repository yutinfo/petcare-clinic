import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { isStaffAppPath, tenantSlugFromHost } from "./tenancy";

beforeEach(() => {
  vi.stubEnv("APP_BASE_DOMAIN", "petcare.app");
  vi.stubEnv("DEV_TENANT_SLUG", "demo");
});
afterEach(() => vi.unstubAllEnvs());

it("รับ subdomain คลินิกและตัด port ออกจาก host", () => {
  expect(tenantSlugFromHost("North-2.Petcare.App:3000")).toBe("north-2");
});

it.each([
  null,
  "petcare.app",
  "clinic.example.com",
  "clinic.petcare.app.example.com",
  "a.petcare.app",
  "bad_slug.petcare.app",
  "nested.clinic.petcare.app",
  `${"a".repeat(41)}.petcare.app`,
  "clinic.petcare.app:invalid",
])("คืน null สำหรับ host ที่ใช้ระบุคลินิกไม่ได้ (%s)", (host) => {
  expect(tenantSlugFromHost(host)).toBeNull();
});

it("อ่าน DEV_TENANT_SLUG เฉพาะบน loopback นอก production", () => {
  expect(tenantSlugFromHost("localhost:3000")).toBe("demo");
  expect(tenantSlugFromHost("127.0.0.1:3000")).toBe("demo");
  vi.stubEnv("DEV_TENANT_SLUG", "bad_slug");
  expect(tenantSlugFromHost("localhost")).toBeNull();
});

it("production ไม่อ่าน DEV_TENANT_SLUG แม้ host เป็น loopback", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(tenantSlugFromHost("localhost:3000")).toBeNull();
  expect(tenantSlugFromHost("127.0.0.1")).toBeNull();
});

it.each(["/landing/hero.webp", "/login", "/portal/login", "/api/auth/session", "/"])(
  "ไม่บังคับล็อกอินพนักงานที่ %s",
  (path) => {
    expect(isStaffAppPath(path)).toBe(false);
  },
);

it("หน้าในสาขายังต้องล็อกอินพนักงาน", () => {
  expect(isStaffAppPath("/bkk/pharmacy")).toBe(true);
});
