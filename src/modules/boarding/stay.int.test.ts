import { beforeAll, describe, expect, it } from "vitest";
import { billStayNights, checkInStay, checkOutStay } from "@/modules/boarding";
import { bangkokBusinessDate } from "@/modules/shared";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { seedMiniClinic, staffContext } from "@/test/clinic-fixture";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

async function giveValidVaccination(f: Awaited<ReturnType<typeof seedMiniClinic>>) {
  await h.migrator.vaccination.create({
    data: {
      tenantId: f.tenantId,
      branchId: f.branchId,
      petId: f.pet.id,
      vaccineName: "วัคซีนทดสอบ",
      administeredAt: new Date(),
      nextDueAt: new Date(`${bangkokBusinessDate()}T00:00:00Z`),
    },
  });
}

describe("ตรวจวัคซีนก่อนรับฝาก", () => {
  async function boardingSetup() {
    const f = await seedMiniClinic(h.migrator);
    const kennel = await h.migrator.resource.create({
      data: { tenantId: f.tenantId, branchId: f.branchId, type: "KENNEL", code: "K-VAX", name: "กรงทดสอบ" },
    });
    const input = {
      petId: f.pet.id,
      kennelResourceId: kennel.id,
      expectedOutAt: `${bangkokBusinessDate(new Date(Date.now() + 86_400_000))}T18:00`,
    };
    return { f, input };
  }

  it("ผู้ไม่มีสิทธิ์ยกเว้นรับฝากไม่ได้แม้ส่งเหตุผลมา", async () => {
    const { f, input } = await boardingSetup();
    const ctx = staffContext(h.app, f, ["boarding:checkin"]);
    const legacyInput = { ...input, vaccineVerified: true };
    await expect(checkInStay(ctx, legacyInput)).rejects.toMatchObject({ code: "BOARDING_VACCINATION_REQUIRED" });
    await expect(checkInStay(ctx, { ...input, waiveVaccineReason: "เอกสารกำลังส่งมา" }))
      .rejects.toMatchObject({ code: "BOARDING_VACCINATION_REQUIRED" });
    expect(await h.migrator.stay.count({ where: { petId: f.pet.id } })).toBe(0);
  });

  it("ผู้มีสิทธิ์ต้องระบุเหตุผล และ audit เก็บเหตุผลเมื่อรับฝากแบบยกเว้น", async () => {
    const { f, input } = await boardingSetup();
    const ctx = staffContext(h.app, f, ["boarding:checkin", "boarding:waive_vaccine"]);
    await expect(checkInStay(ctx, { ...input, waiveVaccineReason: "  " }))
      .rejects.toMatchObject({ code: "BOARDING_VACCINATION_REQUIRED" });
    const stay = await checkInStay(ctx, { ...input, waiveVaccineReason: "  ตรวจเอกสารภายนอกแล้ว  " });
    expect(await h.migrator.stay.findUniqueOrThrow({ where: { id: stay.id } })).toMatchObject({
      vaccineVerifiedAt: null,
      vaccineVerifiedById: null,
    });
    expect(await h.migrator.auditLog.findFirst({ where: { entityId: stay.id } })).toMatchObject({
      action: "boarding.vaccine_waived",
      reason: "ตรวจเอกสารภายนอกแล้ว",
      actorMemberId: f.actorId,
    });
  });

  it("วัคซีนถึงกำหนดวันนี้ตามเวลาไทยยังใช้รับฝากได้", async () => {
    const { f, input } = await boardingSetup();
    await giveValidVaccination(f);
    const stay = await checkInStay(staffContext(h.app, f, ["boarding:checkin"]), input);
    const saved = await h.migrator.stay.findUniqueOrThrow({ where: { id: stay.id } });
    expect(saved.checkInAt).toBeInstanceOf(Date);
    expect(saved.vaccineVerifiedAt).toEqual(saved.checkInAt);
    expect(saved.vaccineVerifiedById).toBe(f.actorId);
    expect(await h.migrator.auditLog.count({ where: { entityId: stay.id, action: "boarding.vaccine_waived" } })).toBe(0);
  });
});

describe("ค่าห้องฝากเลี้ยง", () => {
  it("รับฝากในกรงคนละสาขากับสาขาที่เปิดอยู่ไม่ได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const otherBranch = await h.migrator.branch.create({
      data: { tenantId: f.tenantId, code: "CNX", name: "สาขาทดสอบ" },
    });
    const kennel = await h.migrator.resource.create({
      data: {
        tenantId: f.tenantId, branchId: otherBranch.id, type: "KENNEL", code: "K4", name: "กรง 4",
      },
    });
    const ctx = staffContext(h.app, f, ["boarding:checkin"], [f.branchId, otherBranch.id]);
    const expectedOut = bangkokBusinessDate(new Date(Date.now() + 3 * 86_400_000));

    await expect(checkInStay(ctx, {
      petId: f.pet.id,
      kennelResourceId: kennel.id,
      expectedOutAt: `${expectedOut}T18:00`,
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await h.migrator.stay.count({ where: { kennelResourceId: kennel.id } })).toBe(0);
  });

  it("คิดค่ารายวันแบบ idempotent — รันซ้ำยอดเท่าเดิม", async () => {
    const f = await seedMiniClinic(h.migrator);
    await giveValidVaccination(f);
    const ctx = staffContext(h.app, f);
    const kennel = await h.migrator.resource.create({
      data: {
        tenantId: f.tenantId,
        branchId: f.branchId,
        type: "KENNEL",
        code: "K1",
        name: "กรง 1",
      },
    });
    const today = bangkokBusinessDate();
    const asOf = new Date(`${today}T09:00:00+07:00`);
    const checkInAt = new Date(asOf.getTime() - 2 * 86_400_000);
    const expectedOut = bangkokBusinessDate(new Date(asOf.getTime() + 5 * 86_400_000));
    const stay = await checkInStay(ctx, {
      petId: f.pet.id,
      kennelResourceId: kennel.id,
      expectedOutAt: `${expectedOut}T18:00`,
    });
    await h.migrator.stay.update({
      where: { id: stay.id },
      data: { checkInAt },
    });
    const first = await billStayNights(ctx, stay.id, asOf);
    const second = await billStayNights(ctx, stay.id, asOf);
    expect(first.billedDates.length).toBeGreaterThan(0);
    expect(second.billedDates).toEqual([]);
    expect(first.totalSatang).toBe(first.billedDates.length * 50000);

    const charges = await h.migrator.chargeItem.findMany({ where: { stayId: stay.id } });
    expect(charges).toHaveLength(first.billedDates.length);
  });

  it("เข้าวันนี้ ออกพรุ่งนี้คิดหนึ่งคืน ไม่คิดวันออก", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);
    const kennel = await h.migrator.resource.create({
      data: {
        tenantId: f.tenantId,
        branchId: f.branchId,
        type: "KENNEL",
        code: "K2",
        name: "กรง 2",
      },
    });
    const today = bangkokBusinessDate();
    const yesterday = new Date(`${today}T00:00:00+07:00`);
    yesterday.setTime(yesterday.getTime() - 86_400_000);
    const stay = await h.migrator.stay.create({
      data: {
        tenantId: f.tenantId,
        branchId: f.branchId,
        code: "ST-NIGHT",
        type: "BOARDING",
        status: "CHECKED_IN",
        petId: f.pet.id,
        ownerId: f.owner.id,
        kennelResourceId: kennel.id,
        checkInAt: yesterday,
        expectedOutAt: new Date(Date.now() + 86_400_000),
        dailyRateServiceId: f.board.id,
        dailyRateSatang: 50000,
      },
    });
    await checkOutStay(ctx, stay.id);
    const nights = await h.migrator.chargeItem.findMany({ where: { stayId: stay.id } });
    expect(nights).toHaveLength(1);
    expect(nights[0]?.amountSatang).toBe(50000);
    expect(nights[0]?.description).not.toContain(today);
  });

  it("ไม่มีรายการ BOARD-NIGHT แล้วเช็คอินไม่ได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    await giveValidVaccination(f);
    const ctx = staffContext(h.app, f);
    await h.migrator.serviceItem.delete({ where: { id: f.board.id } });
    const kennel = await h.migrator.resource.create({
      data: {
        tenantId: f.tenantId,
        branchId: f.branchId,
        type: "KENNEL",
        code: "K3",
        name: "กรง 3",
      },
    });
    await expect(
      checkInStay(ctx, {
        petId: f.pet.id,
        kennelResourceId: kennel.id,
        expectedOutAt: `${bangkokBusinessDate(new Date(Date.now() + 3 * 86_400_000))}T18:00`,
      }),
    ).rejects.toThrow(/ตั้งค่า/);
  });
});
