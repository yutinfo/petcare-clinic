import { beforeAll, expect, it } from "vitest";
import { seedMiniClinic, staffContext } from "@/test/clinic-fixture";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { setGroomingStatus, startGroomingJob } from "./jobs";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

it("ปิดงานกรูมมิ่งจากอีกสาขาไม่ได้และไม่ตั้งค่าใช้จ่าย", async () => {
  const f = await seedMiniClinic(h.migrator);
  const otherBranch = await h.migrator.branch.create({
    data: { tenantId: f.tenantId, code: "CNX", name: "สาขาทดสอบ" },
  });
  await h.migrator.serviceItem.create({
    data: {
      tenantId: f.tenantId, code: "GROOM-BATH", name: "อาบน้ำ",
      category: "GROOMING", priceSatang: 30000, taxCode: f.consult.taxCode,
    },
  });
  const ctx = staffContext(h.app, f);
  const job = await startGroomingJob(ctx, { petId: f.pet.id });
  const otherCtx = staffContext(h.app, { ...f, branchId: otherBranch.id }, [
    "grooming:write", "report:tenant",
  ], [f.branchId, otherBranch.id]);

  await expect(setGroomingStatus(otherCtx, job.id, "COMPLETED")).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  expect(await h.migrator.groomingJob.findUnique({ where: { id: job.id } })).toMatchObject({
    status: "IN_PROGRESS",
  });
  expect(await h.migrator.chargeItem.count({ where: { groomingJobId: job.id } })).toBe(0);

  await setGroomingStatus(ctx, job.id, "COMPLETED");
  await setGroomingStatus(ctx, job.id, "COMPLETED");
  expect(await h.migrator.chargeItem.findMany({ where: { groomingJobId: job.id } })).toMatchObject([
    { branchId: f.branchId, amountSatang: 30000 },
  ]);
});
