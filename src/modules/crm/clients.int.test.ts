import { beforeAll, expect, it } from "vitest";
import { issueInvoiceFromCharges, listOpenCharges } from "@/modules/billing";
import { checkInPet } from "@/modules/clinical";
import { SYSTEM_ROLE_PERMISSIONS } from "@/modules/identity";
import { seedMiniClinic, staffContext } from "@/test/clinic-fixture";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { getOwnerProfile, getPetProfile } from "./clients";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

it("กรูมเมอร์อ่านทะเบียนเจ้าของได้ แต่ไม่ได้รับเลขใบกำกับหรือยอดเงิน", async () => {
  const f = await seedMiniClinic(h.migrator);
  const cashier = staffContext(h.app, f);
  await checkInPet(cashier, { petId: f.pet.id });
  const charges = await listOpenCharges(cashier, f.owner.id);
  const invoice = await issueInvoiceFromCharges(cashier, { chargeIds: charges.map((c) => c.id) });

  const authorized = await getOwnerProfile(cashier, f.owner.id);
  expect(authorized.invoices).toMatchObject([
    { number: invoice.number, grandTotalSatang: f.consult.priceSatang },
  ]);
  const groomer = staffContext(h.app, f, SYSTEM_ROLE_PERMISSIONS.GROOMER);
  const profile = await getOwnerProfile(groomer, f.owner.id);
  expect(profile.id).toBe(f.owner.id);
  expect(profile.invoices).toEqual([]);
});

it("กรองประวัติการตรวจและวัคซีนตามสาขาก่อนส่งโปรไฟล์สัตว์", async () => {
  const f = await seedMiniClinic(h.migrator);
  const otherBranch = await h.migrator.branch.create({
    data: { tenantId: f.tenantId, code: "CNX", name: "สาขาทดสอบ" },
  });
  const encounters = await Promise.all([f.branchId, otherBranch.id].map((branchId, index) =>
    h.migrator.encounter.create({
      data: {
        tenantId: f.tenantId, branchId, petId: f.pet.id, ownerId: f.owner.id, number: `VN-${index}`,
      },
    }),
  ));
  const vaccinations = await Promise.all(encounters.map(({ branchId, id }) =>
    h.migrator.vaccination.create({
      data: {
        tenantId: f.tenantId, branchId, petId: f.pet.id, encounterId: id,
        vaccineName: `วัคซีนทดสอบ ${branchId}`, administeredAt: new Date(),
      },
    }),
  ));

  const branchProfile = await getPetProfile(staffContext(h.app, f, ["patient:read"]), f.pet.id);
  expect(branchProfile.encounters.map((e) => e.number)).toEqual(["VN-0"]);
  expect(branchProfile.vaccinations.map((v) => v.name)).toEqual([`วัคซีนทดสอบ ${f.branchId}`]);

  const tenantProfile = await getPetProfile(
    staffContext(h.app, f, SYSTEM_ROLE_PERMISSIONS.OWNER_ADMIN), f.pet.id,
  );
  expect(tenantProfile.encounters.map((e) => e.id).sort()).toEqual(encounters.map((e) => e.id).sort());
  expect(tenantProfile.vaccinations.map((v) => v.id).sort()).toEqual(vaccinations.map((v) => v.id).sort());
});
