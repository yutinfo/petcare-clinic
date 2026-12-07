import { beforeAll, describe, expect, it } from "vitest";
import { getStockAlerts } from "./alerts";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { addLot, seedMiniClinic, staffContext } from "@/test/clinic-fixture";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

describe("แจ้งเตือนคลัง", () => {
  it("ของต่ำกว่าจุดสั่งซื้อ และล็อตใกล้หมดอายุ เรียงตาม FEFO ไม่นับล็อตกักกัน", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);
    await h.migrator.product.update({
      where: { id: f.product.id },
      data: { reorderPointBase: "50", maxStockBase: "200" },
    });
    const unwatched = await h.migrator.product.create({
      data: {
        tenantId: f.tenantId,
        code: "NOPOINT",
        name: "ไม่ได้ตั้งจุดสั่งซื้อ",
        searchKey: "nopoint",
        type: "CONSUMABLE",
        baseUnit: "ชิ้น",
        defaultPriceSatang: 100,
      },
    });
    const base = { tenantId: f.tenantId, branchId: f.branchId, productId: f.product.id, actorId: f.actorId };
    await addLot(h.migrator, { ...base, lotNo: "SOON", expiry: "2026-12-20", qty: 10 });
    await addLot(h.migrator, { ...base, lotNo: "PAST", expiry: "2026-12-01", qty: 5 });
    await addLot(h.migrator, { ...base, lotNo: "LATE", expiry: "2027-06-01", qty: 20 });
    const held = await addLot(h.migrator, { ...base, lotNo: "HELD", expiry: "2026-12-10", qty: 100 });
    await h.migrator.stockLot.update({ where: { id: held.id }, data: { isQuarantined: true } });
    await addLot(h.migrator, { ...base, productId: unwatched.id, lotNo: "X", expiry: "2026-12-15", qty: 1 });

    const alerts = await getStockAlerts(ctx, new Date("2026-12-07T10:00:00+07:00"));

    expect(alerts.today).toBe("2026-12-07");
    expect(alerts.lowStock).toHaveLength(1);
    expect(alerts.lowStock[0]).toMatchObject({
      productCode: "AMX250",
      onHandBase: "35",
      suggestedOrderBase: "165",
      isOut: false,
    });
    expect(alerts.expiring.map((l) => [l.lotNo, l.band, l.daysLeft])).toEqual([
      ["PAST", "EXPIRED", -6],
      ["X", "WITHIN_30", 8],
      ["SOON", "WITHIN_30", 13],
    ]);
  });

  it("ไม่มีสิทธิ์อ่านคลังดูไม่ได้", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f, ["patient:read"]);
    await expect(getStockAlerts(ctx)).rejects.toThrow();
  });
});
