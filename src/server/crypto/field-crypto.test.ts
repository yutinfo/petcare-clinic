import assert from "node:assert/strict";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { decryptField, encryptField } from "./field-crypto";

const legacySecret = "JBSWY3DPEHPK3PXP";

beforeEach(() => {
  vi.stubEnv("FIELD_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("เข้ารหัสแล้วถอดค่าเดิมได้ด้วย IV ใหม่ทุกครั้ง", () => {
  const sealed = encryptField(legacySecret);
  expect(sealed).toMatch(/^v1:[^:]+:[^:]+:[^:]+$/);
  expect(sealed).not.toContain(legacySecret);
  expect(encryptField(legacySecret)).not.toBe(sealed);
  expect(decryptField(sealed)).toBe(legacySecret);
});

it("ปฏิเสธ authentication tag ที่ถูกแก้", () => {
  const [version, iv, encodedTag, ciphertext] = encryptField(legacySecret).split(":");
  assert.ok(encodedTag);
  const tag = Buffer.from(encodedTag, "base64");
  tag.writeUInt8(tag.readUInt8(0) ^ 1, 0);
  expect(() => decryptField([version, iv, tag.toString("base64"), ciphertext].join(":"))).toThrow();
});

it("อ่านค่า Base32 ที่บันทึกก่อนเปิดใช้การเข้ารหัส", () => {
  expect(decryptField(legacySecret)).toBe(legacySecret);
});

it("production ที่ไม่มีคีย์ปฏิเสธทั้งการเขียนและการอ่านค่าเดิม", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("FIELD_ENCRYPTION_KEY", undefined);
  expect(() => encryptField(legacySecret)).toThrow("FIELD_ENCRYPTION_KEY");
  expect(() => decryptField(legacySecret)).toThrow("FIELD_ENCRYPTION_KEY");
});

it("dev/test ที่ไม่มีคีย์ใช้ Base32 เดิมและเตือนเพียงครั้งเดียว", () => {
  vi.stubEnv("FIELD_ENCRYPTION_KEY", undefined);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(encryptField(legacySecret)).toBe(legacySecret);
  expect(decryptField(legacySecret)).toBe(legacySecret);
  expect(warn).toHaveBeenCalledTimes(1);
});
