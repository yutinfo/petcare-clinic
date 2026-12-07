import { describe, expect, it } from "vitest";
import { Secret } from "otpauth";
import {
  createStaffTotp,
  decryptPendingSecret,
  encryptPendingSecret,
  formatSecretForManualEntry,
  generateRecoveryCode,
  generateRecoveryCodes,
  hashRecoveryCode,
  isRecoveryCodeFormat,
  normalizeRecoveryCode,
} from "./mfa";

describe("MFA recovery codes และ TOTP URI", () => {
  it("สร้างรหัสกู้คืนรูปแบบ xxxx-xxxx โดยไม่มีตัวอักษรสับสน 0/o/1/l และไม่ซ้ำกัน", () => {
    const codes = generateRecoveryCodes(10);
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) {
      expect(code).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
      expect(code).not.toMatch(/[01lo]/);
    }
  });

  it("normalize รหัสกู้คืนได้ทั้งตัวพิมพ์ใหญ่ ช่องว่าง และแบบไม่มีขีด", () => {
    const raw = generateRecoveryCode();
    const withoutDash = raw.replace("-", "");
    const upperSpaced = `  ${raw.slice(0, 4).toUpperCase()}  ${raw.slice(5).toUpperCase()}  `;

    expect(normalizeRecoveryCode(raw)).toBe(withoutDash);
    expect(normalizeRecoveryCode(upperSpaced)).toBe(withoutDash);
    expect(normalizeRecoveryCode(withoutDash.toUpperCase())).toBe(withoutDash);

    expect(isRecoveryCodeFormat(raw)).toBe(true);
    expect(isRecoveryCodeFormat(upperSpaced)).toBe(true);
    expect(isRecoveryCodeFormat(withoutDash)).toBe(true);
    expect(isRecoveryCodeFormat("123456")).toBe(false);
    expect(isRecoveryCodeFormat("0000-oooo")).toBe(false);
  });

  it("hash รหัสกู้คืนไม่เท่ารหัสดิบ และตรงกันไม่ว่าจะกรอกแบบมีขีดหรือตัวใหญ่", () => {
    const code = "ab23-cd45";
    const h1 = hashRecoveryCode(code);
    const h2 = hashRecoveryCode("AB23 CD45");
    const h3 = hashRecoveryCode("ab23cd45");

    expect(h1).not.toBe(code);
    expect(h1).not.toBe("ab23cd45");
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h2).toBe(h1);
    expect(h3).toBe(h1);
  });

  it("สร้าง otpauth URI ตรงตามสเปก Google Authenticator", () => {
    const secret = new Secret({ size: 20 }).base32;
    const uri = createStaffTotp("ann@demo.local", secret).toString();
    const parsed = new URL(uri);

    expect(parsed.protocol).toBe("otpauth:");
    expect(parsed.host).toBe("totp");
    expect(decodeURIComponent(parsed.pathname)).toBe("/PetCare:ann@demo.local");
    expect(parsed.searchParams.get("issuer")).toBe("PetCare");
    expect(parsed.searchParams.get("secret")).toBe(secret);
    expect(parsed.searchParams.get("algorithm")).toBe("SHA1");
    expect(parsed.searchParams.get("digits")).toBe("6");
    expect(parsed.searchParams.get("period")).toBe("30");
  });

  it("จัดกลุ่ม secret ทีละ 4 ตัวอักษรสำหรับพิมพ์เอง", () => {
    expect(formatSecretForManualEntry("ABCDEFGHIJKLMNOP")).toBe("ABCD EFGH IJKL MNOP");
  });

  it("pending secret ผูกกับ userId และหมดอายุตามเวลา", () => {
    const secret = new Secret({ size: 20 }).base32;
    const now = 1_700_000_000_000;
    const token = encryptPendingSecret("user-1", secret, now);

    expect(token).not.toContain(secret);
    expect(decryptPendingSecret("user-1", token, now + 1000)).toBe(secret);
    expect(decryptPendingSecret("user-2", token, now + 1000)).toBeNull();
    expect(decryptPendingSecret("user-1", token, now + 11 * 60 * 1000)).toBeNull();
    expect(decryptPendingSecret("user-1", `${token}x`, now + 1000)).toBeNull();
  });
});
