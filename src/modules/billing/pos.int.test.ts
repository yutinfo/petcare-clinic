import { beforeAll, describe, expect, it } from "vitest";
import { bangkokBusinessDate } from "@/modules/shared";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { addLot, seedMiniClinic, staffContext } from "@/test/clinic-fixture";
import { addManualCharge, insertChargeItem } from "./charge";
import { addPosLine } from "./pos";

function plusDays(days: number): string {
  return bangkokBusinessDate(new Date(Date.now() + days * 86_400_000));
}

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

async function retailProduct(tenantId: string) {
  return h.migrator.product.create({
    data: {
      tenantId,
      code: `TOY-${tenantId.slice(0, 8)}`,
      name: "ลูกบอลยาง",
      searchKey: "toyball",
      type: "RETAIL",
      baseUnit: "ชิ้น",
      defaultPriceSatang: 8900,
      requiresPrescription: false,
      taxCode: "VAT7",
    },
  });
}

describe("POS หน้าร้าน", () => {
  it("ปฏิเสธสัตว์ของเจ้าของคนอื่นก่อนเปิดรายการขาย", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f, ["billing:charge"]);
    const otherOwner = await h.migrator.owner.create({
      data: { tenantId: f.tenantId, code: "O-2", firstName: "สุภา", searchKey: "" },
    });
    const product = await retailProduct(f.tenantId);
    await addLot(h.migrator, {
      tenantId: f.tenantId,
      branchId: f.branchId,
      productId: product.id,
      lotNo: "TOY-OK",
      expiry: plusDays(30),
      qty: 5,
      actorId: f.actorId,
    });

    await expect(addPosLine(ctx, {
      ownerId: otherOwner.id,
      petId: f.pet.id,
      productId: product.id,
      qty: "1",
    })).rejects.toMatchObject({ code: "BILLING_PET_OWNER_MISMATCH" });
    expect(await h.migrator.posSale.count({ where: { tenantId: f.tenantId } })).toBe(0);
    expect(await h.migrator.chargeItem.count({ where: { tenantId: f.tenantId } })).toBe(0);
  });

  it("การเพิ่มค่าใช้จ่ายด้วยตนเองปฏิเสธเจ้าของต่างคลินิกด้วยรหัสธุรกิจ", async () => {
    const f = await seedMiniClinic(h.migrator);
    const foreignClinic = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f, ["billing:charge"]);

    await expect(addManualCharge(ctx, {
      ownerId: foreignClinic.owner.id,
      sourceType: "MANUAL",
      itemType: "SERVICE",
      serviceItemId: f.consult.id,
      description: f.consult.name,
      qty: 1,
      unitPriceSatang: f.consult.priceSatang,
      taxCode: f.consult.taxCode,
    })).rejects.toMatchObject({ code: "BILLING_OWNER_NOT_FOUND" });
    expect(await h.migrator.chargeItem.count({ where: { tenantId: f.tenantId } })).toBe(0);
  });

  it("FK ปฏิเสธเจ้าของต่างคลินิกเมื่อเขียนใบขายผ่านฐานข้อมูลโดยตรง", async () => {
    const f = await seedMiniClinic(h.migrator);
    const foreignClinic = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);

    await expect(ctx.tx((tx) => tx.posSale.create({
      data: {
        tenantId: f.tenantId, branchId: f.branchId, ownerId: foreignClinic.owner.id,
        number: "POS-TEST", cashierId: f.actorId,
      },
    }))).rejects.toMatchObject({ code: "P2003" });
  });

  it.each(["เจ้าของ", "สัตว์"])("FK ปฏิเสธ%sต่างคลินิกเมื่อบันทึกค่าใช้จ่ายโดยตรง", async (foreign) => {
    const f = await seedMiniClinic(h.migrator);
    const foreignClinic = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);

    await expect(ctx.tx((tx) => insertChargeItem(tx, f.tenantId, f.branchId, f.actorId, {
      ownerId: foreign === "เจ้าของ" ? foreignClinic.owner.id : f.owner.id,
      petId: foreign === "สัตว์" ? foreignClinic.pet.id : null,
      sourceType: "MANUAL",
      itemType: "SERVICE",
      serviceItemId: f.consult.id,
      description: f.consult.name,
      qty: 1,
      unitPriceSatang: f.consult.priceSatang,
      taxCode: f.consult.taxCode,
    }))).rejects.toMatchObject({ code: "P2003" });
  });

  it("สินค้าไม่มีสต็อกใช้ได้แล้วเพิ่มในบิลไม่ได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);
    const product = await retailProduct(f.tenantId);
    await expect(
      addPosLine(ctx, { ownerId: f.owner.id, productId: product.id, qty: "1" }),
    ).rejects.toThrow(/หมดสต็อก/);
    const charges = await h.migrator.chargeItem.findMany({ where: { productId: product.id } });
    expect(charges).toHaveLength(0);
  });

  it("ล็อตหมดอายุอย่างเดียวเพิ่มใน POS ไม่ได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);
    const product = await retailProduct(f.tenantId);
    await addLot(h.migrator, {
      tenantId: f.tenantId,
      branchId: f.branchId,
      productId: product.id,
      lotNo: "TOY-OLD",
      expiry: "2000-01-01",
      qty: 10,
      actorId: f.actorId,
    });
    await expect(
      addPosLine(ctx, { ownerId: f.owner.id, productId: product.id, qty: "1" }),
    ).rejects.toThrow(/หมดสต็อก/);
    const charges = await h.migrator.chargeItem.findMany({ where: { productId: product.id } });
    expect(charges).toHaveLength(0);
  });

  it("มีล็อตใช้ได้จึงเพิ่มในบิลได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);
    const product = await retailProduct(f.tenantId);
    await addLot(h.migrator, {
      tenantId: f.tenantId,
      branchId: f.branchId,
      productId: product.id,
      lotNo: "TOY-OK",
      expiry: plusDays(400),
      qty: 5,
      actorId: f.actorId,
    });
    const out = await addPosLine(ctx, { ownerId: f.owner.id, productId: product.id, qty: "1" });
    expect(out.posSaleId.length).toBeGreaterThan(8);
    const charges = await h.migrator.chargeItem.findMany({ where: { productId: product.id } });
    expect(charges).toHaveLength(1);
    expect(charges[0]?.amountSatang).toBe(8900);
  });
});
