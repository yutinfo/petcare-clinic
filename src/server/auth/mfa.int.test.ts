import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { BusinessError } from "@/modules/shared";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import {
  beginMfaEnrollment,
  confirmMfaEnrollment,
  consumeRecoveryCode,
  createStaffTotp,
  disableMfa,
  getMfaStatus,
  regenerateRecoveryCodes,
} from "./mfa";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

async function createActiveStaffUser() {
  const email = `mfa-${randomUUID().slice(0, 8)}@demo.local`;
  return h.migrator.user.create({
    data: {
      email,
      displayName: "ผู้ทดสอบ MFA",
      status: "ACTIVE",
    },
  });
}

describe("MFA enrollment และ recovery codes บน PostgreSQL (app_user)", () => {
  it("ลงทะเบียน → ยืนยันผิดไม่บันทึก → ยืนยันถูก → ใช้รหัสกู้คืนได้ครั้งเดียว → สร้างใหม่แล้วชุดเก่าใช้ไม่ได้ → ปิด MFA ล้างทุกอย่าง", async () => {
    const user = await createActiveStaffUser();

    // 1. beginMfaEnrollment ยังไม่บันทึกลง User
    const setup = await beginMfaEnrollment(user.id, h.app);
    expect(setup.qrSvg).toContain("<svg");
    expect(setup.otpauthUri).toContain("issuer=PetCare");

    const beforeConfirm = await h.app.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(beforeConfirm.mfaEnabledAt).toBeNull();
    expect(beforeConfirm.mfaSecret).toBeNull();

    // 2. token ผิดตอนยืนยัน → โยน error และไม่บันทึกอะไรเลย
    await expect(
      confirmMfaEnrollment(user.id, setup.encryptedPendingSecret, "000000", h.app),
    ).rejects.toThrow(BusinessError);

    const afterWrongToken = await h.app.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(afterWrongToken.mfaEnabledAt).toBeNull();
    expect(afterWrongToken.mfaSecret).toBeNull();
    expect(await h.app.mfaRecoveryCode.count({ where: { userId: user.id } })).toBe(0);

    // 3. ยืนยันด้วย TOTP ถูกต้อง → บันทึก MFA และสร้างรหัสกู้คืน 10 ตัว (เก็บเฉพาะ hash)
    const totp = createStaffTotp(user.email!, setup.secretBase32);
    const enrolled = await confirmMfaEnrollment(
      user.id,
      setup.encryptedPendingSecret,
      totp.generate(),
      h.app,
    );
    expect(enrolled.recoveryCodes).toHaveLength(10);

    const storedCodes = await h.app.mfaRecoveryCode.findMany({ where: { userId: user.id } });
    expect(storedCodes).toHaveLength(10);
    for (const row of storedCodes) {
      expect(enrolled.recoveryCodes).not.toContain(row.codeHash);
      expect(row.usedAt).toBeNull();
    }

    // 4. รหัสกู้คืนใช้ได้ครั้งเดียว (ทดสอบยิงพร้อมกันสองคำขอ)
    const [firstCode, unusedOldCode] = enrolled.recoveryCodes;
    expect(firstCode).toBeTruthy();
    expect(unusedOldCode).toBeTruthy();
    if (!firstCode || !unusedOldCode) throw new Error("expected 10 recovery codes");

    const [r1, r2] = await Promise.all([
      consumeRecoveryCode(user.id, firstCode.toUpperCase().replace("-", " "), h.app),
      consumeRecoveryCode(user.id, firstCode, h.app),
    ]);
    expect([r1, r2].filter(Boolean)).toHaveLength(1);
    expect(await consumeRecoveryCode(user.id, firstCode, h.app)).toBe(false);

    const statusAfterUse = await getMfaStatus(user.id, h.app);
    expect(statusAfterUse.enabled).toBe(true);
    expect(statusAfterUse.remainingRecoveryCodes).toBe(9);

    // 5. สร้างรหัสกู้คืนใหม่ → ชุดเก่าที่ยังไม่ได้ใช้จะใช้ไม่ได้ทันที
    const regen = await regenerateRecoveryCodes(user.id, totp.generate(), h.app);
    expect(regen.recoveryCodes).toHaveLength(10);
    const [newCode0, newCode1] = regen.recoveryCodes;
    if (!newCode0 || !newCode1) throw new Error("expected 10 regenerated codes");
    expect(await consumeRecoveryCode(user.id, unusedOldCode, h.app)).toBe(false);
    expect(await consumeRecoveryCode(user.id, newCode0, h.app)).toBe(true);

    // 6. ปิด MFA → ล้าง mfaSecret, mfaEnabledAt และรหัสกู้คืนทั้งหมด
    await disableMfa(user.id, newCode1, h.app);

    const afterDisable = await h.app.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(afterDisable.mfaEnabledAt).toBeNull();
    expect(afterDisable.mfaSecret).toBeNull();
    expect(await h.app.mfaRecoveryCode.count({ where: { userId: user.id } })).toBe(0);
  });

  it("ลองรหัสผิดครบ 5 ครั้งแล้ว ครั้งที่ 6 ถูกปฏิเสธแม้รหัสถูก และยังไม่เปิด MFA", async () => {
    const user = await createActiveStaffUser();
    const setup = await beginMfaEnrollment(user.id, h.app);
    for (let i = 0; i < 5; i++) {
      await expect(
        confirmMfaEnrollment(user.id, setup.encryptedPendingSecret, "000000", h.app),
      ).rejects.toMatchObject({ code: "MFA_INVALID_TOKEN" });
    }
    const totp = createStaffTotp(user.email!, setup.secretBase32);
    await expect(
      confirmMfaEnrollment(user.id, setup.encryptedPendingSecret, totp.generate(), h.app),
    ).rejects.toMatchObject({ code: "MFA_RATE_LIMITED" });
    expect((await getMfaStatus(user.id, h.app)).enabled).toBe(false);
  });
});
