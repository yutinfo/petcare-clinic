import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  checkInPet,
  getVaccinationCertificate,
  issueVaccinationCertificate,
  listDueVaccinations,
  listVaccineProducts,
  recordVaccination,
} from "@/modules/clinical";
import { bangkokBusinessDate } from "@/modules/shared";
import { addLot, seedMiniClinic, staffContext } from "@/test/clinic-fixture";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

const dateFromToday = (days: number) => bangkokBusinessDate(new Date(Date.now() + days * 86_400_000));

async function stockVaccine(defaultPriceSatang = 25000) {
  const f = await seedMiniClinic(h.migrator);
  const product = await h.migrator.product.create({
    data: {
      tenantId: f.tenantId, code: "VAX", name: "วัคซีนทดสอบ", searchKey: "", type: "VACCINE",
      baseUnit: "โดส", defaultPriceSatang, taxCode: "EXEMPT",
    },
  });
  const stock = { ...f, productId: product.id, qty: 3 };
  const expired = await addLot(h.migrator, { ...stock, lotNo: "EXPIRED", expiry: dateFromToday(-1) });
  const later = await addLot(h.migrator, { ...stock, lotNo: "LATER", expiry: dateFromToday(30) });
  const first = await addLot(h.migrator, { ...stock, lotNo: "FIRST", expiry: dateFromToday(0) });
  return { f, product, first, later, expired, ctx: staffContext(h.app, f, ["clinical:sign"]) };
}

describe("บันทึกวัคซีน", () => {
  it("ตัดล็อต FEFO หนึ่งโดส เก็บเลขล็อต และคิดราคาจากสินค้าครั้งเดียวเมื่อส่งคำขอซ้ำ", async () => {
    const { f, product, first, ctx } = await stockVaccine();
    const input = {
      petId: f.pet.id, productId: product.id, vaccineType: "RABIES", nextDueAt: dateFromToday(7),
      requestId: randomUUID(), chargeSatang: 10,
    };
    const [saved, retry] = await Promise.all([recordVaccination(ctx, input), recordVaccination(ctx, input)]);
    expect(retry.id).toBe(saved.id);
    expect(saved).toMatchObject({ lotNo: first.lotNo, expiryDate: first.expiryDate, certificateNo: null });
    const stock = await h.migrator.stockOnHand.findMany({ where: { productId: product.id }, include: { lot: true } });
    expect(Object.fromEntries(stock.map((row) => [row.lot.lotNo, row.qtyBase.toNumber()]))).toEqual({
      EXPIRED: 3, FIRST: 2, LATER: 3,
    });
    expect(await h.migrator.chargeItem.findMany({ where: { petId: f.pet.id } })).toMatchObject([{
      productId: product.id, ownerId: f.owner.id, amountSatang: 25000, taxCode: "EXEMPT", sourceType: "MANUAL",
    }]);
    expect(await h.migrator.auditLog.count({ where: { entityId: saved.id, action: "vaccination.recorded" } })).toBe(1);
    expect(await h.migrator.documentSequence.count({ where: { tenantId: f.tenantId, docType: "VC" } })).toBe(0);
  });

  it("ถ้าตั้งค่าใช้จ่ายล้มเหลว จะคืนสต็อกและไม่เหลือประวัติวัคซีน", async () => {
    const { f, product, first, ctx } = await stockVaccine(-1);
    const requestId = randomUUID();
    await expect(recordVaccination(ctx, { petId: f.pet.id, productId: product.id, requestId }))
      .rejects.toMatchObject({ code: "VACCINATION_INVALID_PRICE" });
    const stock = await h.migrator.stockOnHand.findFirstOrThrow({ where: { lotId: first.id } });
    expect(stock.qtyBase.toNumber()).toBe(3);
    expect(await h.migrator.stockMovement.count({ where: { refId: requestId } })).toBe(0);
    expect(await h.migrator.vaccination.count({ where: { id: requestId } })).toBe(0);
    expect(await h.migrator.chargeItem.count({ where: { petId: f.pet.id } })).toBe(0);
  });

  it("ไม่มีล็อตที่จ่ายได้ครบหนึ่งโดสจะเลือกสินค้าหรือตัดสต็อกไม่ได้", async () => {
    const { f, product, first, later, ctx } = await stockVaccine();
    await h.migrator.stockMovement.createMany({
      data: [first, later].map((lot) => ({
        tenantId: f.tenantId, branchId: f.branchId, productId: product.id, lotId: lot.id,
        type: "ADJUST_OUT", qtyBase: -2.5, performedById: f.actorId,
      })),
    });
    expect(await listVaccineProducts(ctx)).toEqual([]);
    await expect(recordVaccination(ctx, { petId: f.pet.id, productId: product.id }))
      .rejects.toMatchObject({ code: "STOCK_INSUFFICIENT" });
  });

  it("ผู้ไม่มีสิทธิ์ลงนามทางคลินิกบันทึกวัคซีนไม่ได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f, ["patient:read", "clinical:write"]);
    await expect(recordVaccination(ctx, { petId: f.pet.id, vaccineName: "วัคซีนตัวอย่าง" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await h.migrator.vaccination.count({ where: { petId: f.pet.id } })).toBe(0);
  });

  it("คิดค่าวัคซีนนอกคลังด้วยรหัสภาษีของบริการที่ตั้งไว้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f, ["clinical:sign"]);
    const input = { petId: f.pet.id, vaccineName: "วัคซีนนอกคลัง", chargeSatang: 19900 };
    await expect(recordVaccination(ctx, input)).rejects.toThrow(/VAX-ADMIN/);
    const service = await h.migrator.serviceItem.create({ data: {
      tenantId: f.tenantId, code: "VAX-ADMIN", name: "บริการฉีดวัคซีน", category: "VACCINE",
      priceSatang: 25000, taxCode: "VAT0",
    } });
    const vaccination = await recordVaccination(ctx, input);
    expect(vaccination.productId).toBeNull();
    expect(await h.migrator.chargeItem.findMany({ where: { petId: f.pet.id } })).toMatchObject([{
      itemType: "SERVICE", serviceItemId: service.id, taxCode: "VAT0", amountSatang: 19900,
    }]);
    expect(await h.migrator.stockMovement.count({ where: { tenantId: f.tenantId } })).toBe(0);
  });

  it("บันทึกกับเคสของสัตว์และสาขาที่ตรงกันเท่านั้น", async () => {
    const f = await seedMiniClinic(h.migrator);
    const branch = await h.migrator.branch.create({ data: { tenantId: f.tenantId, code: "CNX", name: "สาขาทดสอบ" } });
    const clinic = staffContext(h.app, f);
    const { encounterId } = await checkInPet(clinic, { petId: f.pet.id });
    const differentBranch = staffContext(h.app, { ...f, branchId: branch.id });
    const differentPet = await h.migrator.pet.create({ data: {
      tenantId: f.tenantId, ownerId: f.owner.id, code: "P-2", name: "สัตว์อีกตัว", searchKey: "", speciesId: f.species.id,
    } });
    const input = { petId: f.pet.id, encounterId, vaccineName: "วัคซีนตัวอย่าง" };
    await expect(recordVaccination(differentBranch, input)).rejects.toMatchObject({ code: "VACCINATION_ENCOUNTER_NOT_FOUND" });
    await expect(recordVaccination(clinic, { ...input, petId: differentPet.id })).rejects.toMatchObject({ code: "VACCINATION_ENCOUNTER_NOT_FOUND" });
    expect((await recordVaccination(clinic, input)).encounterId).toBe(encounterId);
  });
});

describe("ใบรับรองวัคซีน", () => {
  it("ออกใบรับรองพร้อมกันได้เลข VC เดียวและใช้เลขลำดับเพียงหนึ่งเลข", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);
    const { id } = await recordVaccination(ctx, { petId: f.pet.id, vaccineName: "วัคซีนนอกคลัง" });
    expect((await getVaccinationCertificate(ctx, id, f.pet.id)).vaccination.certificateNo).toBeNull();
    const [first, second] = await Promise.all([issueVaccinationCertificate(ctx, id), issueVaccinationCertificate(ctx, id)]);
    expect(first.vaccination.certificateNo).toMatch(/^VC-BKK-\d{4}-000001$/);
    expect(second.vaccination.certificateNo).toBe(first.vaccination.certificateNo);
    expect(first.vaccination.pet.owner.id).toBe(f.owner.id);
    expect(await h.migrator.documentSequence.findMany({ where: { tenantId: f.tenantId, docType: "VC" } }))
      .toMatchObject([{ lastNumber: 1 }]);
  });

  it("เปิดใบรับรองด้วยเส้นทางชื่อสัตว์ไม่ตรงกันหรือจากสาขาที่ไม่มีสิทธิ์ไม่ได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);
    const { id } = await recordVaccination(ctx, { petId: f.pet.id, vaccineName: "วัคซีนตัวอย่าง" });
    const branch = await h.migrator.branch.create({ data: { tenantId: f.tenantId, code: "CNX", name: "สาขาทดสอบ" } });
    const differentBranch = staffContext(h.app, { ...f, branchId: branch.id }, ["patient:read", "clinical:sign"]);
    await expect(getVaccinationCertificate(ctx, id, randomUUID())).rejects.toMatchObject({ code: "VACCINATION_NOT_FOUND" });
    await expect(getVaccinationCertificate(differentBranch, id, f.pet.id)).rejects.toMatchObject({ code: "VACCINATION_NOT_FOUND" });
    await expect(issueVaccinationCertificate(differentBranch, id)).rejects.toMatchObject({ code: "VACCINATION_NOT_FOUND" });
  });
});

describe("รายการวัคซีนครบกำหนด", () => {
  it("ใช้เฉพาะเข็มล่าสุดต่อชนิดหรือชื่อ และนับขอบ 7/30 วันกับเลยกำหนด 90 วัน", async () => {
    const f = await seedMiniClinic(h.migrator);
    const vet = staffContext(h.app, f);
    const desk = staffContext(h.app, f, ["patient:read"]);
    const administeredAt = new Date(Date.now() - 120 * 86_400_000);
    await h.migrator.ownerPhone.create({
      data: { tenantId: f.tenantId, ownerId: f.owner.id, raw: "0812345678", digits: "0812345678", isPrimary: true },
    });
    const record = (vaccineName: string, days: number, vaccineType?: string) => recordVaccination(vet, {
      petId: f.pet.id, vaccineName, vaccineType, administeredAt, nextDueAt: dateFromToday(days),
    });
    await record("ครบกำหนด 7 วัน", 7);
    await record("ครบกำหนด 30 วัน", 30);
    await record("เลยกำหนด 90 วัน", -90);
    await record("เลยช่วงติดตาม", -91);
    await record("ชื่อรุ่นเก่า", 2, "RABIES");
    await record("ชื่อเดียวกัน", 3);
    await recordVaccination(vet, { petId: f.pet.id, vaccineName: "ชื่อรุ่นใหม่", vaccineType: "rabies" });
    await recordVaccination(vet, { petId: f.pet.id, vaccineName: "ชื่อเดียวกัน", nextDueAt: dateFromToday(60) });

    const inSeven = await listDueVaccinations(desk, { withinDays: 7 });
    expect(inSeven.map((row) => [row.vaccineName, row.daysLeft])).toEqual([
      ["เลยกำหนด 90 วัน", -90], ["ครบกำหนด 7 วัน", 7],
    ]);
    expect(inSeven[1]).toMatchObject({ petName: f.pet.name, ownerName: f.owner.firstName, phone: "0812345678" });
    const inThirty = await listDueVaccinations(desk, { withinDays: 30 });
    expect(inThirty.map((row) => row.daysLeft)).toEqual([-90, 7, 30]);
  });
});
