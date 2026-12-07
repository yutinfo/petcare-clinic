import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { checkInPet } from "@/modules/clinical";
import { bangkokBusinessDate } from "@/modules/shared";
import { resetRateLimitStoreForTests } from "@/server/auth/rate-limit";
import { addLot, seedMiniClinic, staffContext } from "@/test/clinic-fixture";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { dispensePrescription, prescribe } from "./index";

const WITNESS_PASSWORD = "witness-pass-1";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

beforeEach(() => {
  resetRateLimitStoreForTests();
});

async function addStaff(
  f: { tenantId: string; branchId: string },
  roleId: string,
  name: string,
  opts: { licenseNo?: string; password?: string; branchIds?: string[]; status?: "ACTIVE" | "SUSPENDED" } = {},
) {
  const user = await h.migrator.user.create({
    data: {
      email: `${name}-${randomUUID().slice(0, 8)}@test.local`,
      displayName: name,
      status: "ACTIVE",
      passwordHash: opts.password ? await bcrypt.hash(opts.password, 4) : null,
    },
  });
  const membership = await h.migrator.membership.create({
    data: {
      tenantId: f.tenantId,
      userId: user.id,
      roleId,
      status: opts.status ?? "ACTIVE",
      licenseNo: opts.licenseNo,
      branches: { create: (opts.branchIds ?? [f.branchId]).map((branchId) => ({ branchId })) },
    },
  });
  return { userId: user.id, membershipId: membership.id };
}

function ctxFor(f: { tenantId: string; branchId: string }, who: { userId: string; membershipId: string }) {
  const ctx = staffContext(h.app, { ...f, actorId: who.membershipId });
  return { ...ctx, actor: { ...ctx.actor, userId: who.userId, membershipId: who.membershipId } };
}

async function controlledSetup(opts: { vetLicense?: string } = {}) {
  const f = await seedMiniClinic(h.migrator);
  await h.migrator.product.update({
    where: { id: f.product.id },
    data: { isControlled: true, controlledClass: "วัตถุออกฤทธิ์ประเภท 2" },
  });
  const role = await h.migrator.role.create({
    data: { tenantId: f.tenantId, key: `STAFF-${randomUUID().slice(0, 6)}`, name: "เจ้าหน้าที่" },
  });
  const vet = await addStaff(f, role.id, "หมอ", { licenseNo: opts.vetLicense ?? "ท.ส.12345" });
  const pharmacist = await addStaff(f, role.id, "เภสัช", { password: "pharm-pass" });
  const witness = await addStaff(f, role.id, "พยาน", { password: WITNESS_PASSWORD });
  await addLot(h.migrator, {
    tenantId: f.tenantId,
    branchId: f.branchId,
    productId: f.product.id,
    lotNo: "CTRL-1",
    expiry: bangkokBusinessDate(new Date(Date.now() + 200 * 86_400_000)),
    qty: 50,
    actorId: pharmacist.membershipId,
  });

  const vetCtx = ctxFor(f, vet);
  const checked = await checkInPet(vetCtx, { petId: f.pet.id, weightKg: "10" });
  const rx = await prescribe(vetCtx, {
    encounterId: checked.encounterId,
    productId: f.product.id,
    route: "PO",
    frequencyCode: "BID",
    durationDays: 2,
    doseAmount: "1",
  });
  return { f, role, vet, pharmacist, witness, rx, pharmCtx: ctxFor(f, pharmacist) };
}

async function dispenseCount(prescriptionId: string) {
  return h.migrator.dispense.count({ where: { prescriptionId } });
}

describe("SEC-06 จ่ายยาควบคุม", () => {
  it("จ่ายได้เมื่อมีพยานคนละคนยืนยันด้วยรหัสผ่าน และทะเบียนบันทึกสัตว์ ผู้สั่ง ผู้จ่าย พยาน", async () => {
    const s = await controlledSetup();
    const out = await dispensePrescription(s.pharmCtx, {
      prescriptionId: s.rx.id,
      witness: { membershipId: s.witness.membershipId, password: WITNESS_PASSWORD },
    });

    const dispense = await h.migrator.dispense.findUniqueOrThrow({ where: { id: out.dispenseId } });
    expect(dispense.witnessId).toBe(s.witness.membershipId);

    const entry = await h.migrator.controlledDrugEntry.findFirstOrThrow({
      where: { productId: s.f.product.id, qtyBase: { lt: 0 } },
    });
    expect(entry.witnessId).toBe(s.witness.membershipId);
    expect(entry.prescriberId).toBe(s.vet.membershipId);
    expect(entry.petId).toBe(s.f.pet.id);
    expect(entry.performedById).toBe(s.pharmacist.membershipId);
    expect(entry.balanceAfterBase.toString()).toBe("46");
  });

  it("ไม่จ่ายเมื่อไม่มีพยาน", async () => {
    const s = await controlledSetup();
    await expect(dispensePrescription(s.pharmCtx, { prescriptionId: s.rx.id })).rejects.toMatchObject({
      code: "CONTROLLED_WITNESS_REQUIRED",
    });
    expect(await dispenseCount(s.rx.id)).toBe(0);
  });

  it("ไม่จ่ายเมื่อพยานเป็นคนเดียวกับผู้จ่าย", async () => {
    const s = await controlledSetup();
    await expect(
      dispensePrescription(s.pharmCtx, {
        prescriptionId: s.rx.id,
        witness: { membershipId: s.pharmacist.membershipId, password: "pharm-pass" },
      }),
    ).rejects.toMatchObject({ code: "CONTROLLED_WITNESS_SAME_PERSON" });
    expect(await dispenseCount(s.rx.id)).toBe(0);
  });

  it("ไม่จ่ายเมื่อรหัสผ่านพยานผิด หรือพยานไม่ได้อยู่สาขานี้ หรือถูกระงับ", async () => {
    const s = await controlledSetup();
    const otherBranch = await h.migrator.branch.create({
      data: { tenantId: s.f.tenantId, code: "CNX", name: "อีกสาขา" },
    });
    const outsider = await addStaff(s.f, s.role.id, "คนสาขาอื่น", {
      password: WITNESS_PASSWORD,
      branchIds: [otherBranch.id],
    });
    const suspended = await addStaff(s.f, s.role.id, "ถูกระงับ", {
      password: WITNESS_PASSWORD,
      status: "SUSPENDED",
    });

    for (const witness of [
      { membershipId: s.witness.membershipId, password: "wrong" },
      { membershipId: outsider.membershipId, password: WITNESS_PASSWORD },
      { membershipId: suspended.membershipId, password: WITNESS_PASSWORD },
    ]) {
      await expect(
        dispensePrescription(s.pharmCtx, { prescriptionId: s.rx.id, witness }),
      ).rejects.toMatchObject({ code: "CONTROLLED_WITNESS_INVALID" });
    }
    expect(await dispenseCount(s.rx.id)).toBe(0);
  });

  it("หยุดให้เดารหัสผ่านพยานหลัง 5 ครั้ง แม้ครั้งที่ 6 จะถูก", async () => {
    const s = await controlledSetup();
    for (let i = 0; i < 5; i++) {
      await expect(
        dispensePrescription(s.pharmCtx, {
          prescriptionId: s.rx.id,
          witness: { membershipId: s.witness.membershipId, password: `guess-${i}` },
        }),
      ).rejects.toMatchObject({ code: "CONTROLLED_WITNESS_INVALID" });
    }
    await expect(
      dispensePrescription(s.pharmCtx, {
        prescriptionId: s.rx.id,
        witness: { membershipId: s.witness.membershipId, password: WITNESS_PASSWORD },
      }),
    ).rejects.toMatchObject({ code: "CONTROLLED_WITNESS_RATE_LIMITED" });
    expect(await dispenseCount(s.rx.id)).toBe(0);
  });

  it("ไม่จ่ายเมื่อผู้สั่งไม่มีเลขใบอนุญาต", async () => {
    const s = await controlledSetup({ vetLicense: "  " });
    await expect(
      dispensePrescription(s.pharmCtx, {
        prescriptionId: s.rx.id,
        witness: { membershipId: s.witness.membershipId, password: WITNESS_PASSWORD },
      }),
    ).rejects.toMatchObject({ code: "CONTROLLED_PRESCRIBER_LICENSE_REQUIRED" });
    expect(await dispenseCount(s.rx.id)).toBe(0);
  });

  it("ฐานข้อมูลปฏิเสธการตัดสต็อกยาควบคุมตามใบสั่งที่ไม่มีพยาน แม้ข้ามชั้นแอป", async () => {
    const s = await controlledSetup();
    const dispense = await h.migrator.dispense.create({
      data: {
        tenantId: s.f.tenantId,
        branchId: s.f.branchId,
        prescriptionId: s.rx.id,
        productId: s.f.product.id,
        qtyBase: 1,
        dispensedById: s.pharmacist.membershipId,
      },
    });
    const lot = await h.migrator.stockLot.findFirstOrThrow({ where: { productId: s.f.product.id } });
    const movement = (witnessId: string | null) =>
      h.migrator.$transaction(async (tx) => {
        await tx.dispense.update({ where: { id: dispense.id }, data: { witnessId } });
        await tx.stockMovement.create({
          data: {
            tenantId: s.f.tenantId,
            branchId: s.f.branchId,
            productId: s.f.product.id,
            lotId: lot.id,
            type: "DISPENSE",
            qtyBase: -1,
            refType: "PRESCRIPTION",
            refId: s.rx.id,
            dispenseId: dispense.id,
            performedById: s.pharmacist.membershipId,
          },
        });
      });

    await expect(movement(null)).rejects.toThrow(/needs a witness/);
    await expect(movement(s.pharmacist.membershipId)).rejects.toThrow(/needs a witness/);
    await expect(movement(s.witness.membershipId)).resolves.toBeUndefined();
  });

  it("ยาที่ไม่ใช่ยาควบคุมยังจ่ายได้โดยไม่ต้องมีพยานเหมือนเดิม", async () => {
    const s = await controlledSetup();
    await h.migrator.product.update({ where: { id: s.f.product.id }, data: { isControlled: false } });
    const out = await dispensePrescription(s.pharmCtx, { prescriptionId: s.rx.id });
    const dispense = await h.migrator.dispense.findUniqueOrThrow({ where: { id: out.dispenseId } });
    expect(dispense.witnessId).toBeNull();
  });
});
