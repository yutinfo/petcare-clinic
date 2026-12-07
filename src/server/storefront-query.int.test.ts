import { beforeAll, describe, expect, it } from "vitest";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { seedMiniClinic } from "@/test/clinic-fixture";
import { loadStorefront } from "./storefront-query";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

const product = (tenantId: string, code: string, extra: Record<string, unknown>) => ({
  tenantId,
  code,
  name: code,
  searchKey: code.toLowerCase(),
  baseUnit: "ชิ้น",
  defaultPriceSatang: 10000,
  type: "RETAIL" as const,
  ...extra,
});

describe("แค็ตตาล็อกหน้าแรกสาธารณะ", () => {
  it("แสดงเฉพาะสินค้าขายทั่วไปของคลินิกนี้ ไม่มียา วัคซีน หรือของคลินิกอื่น", async () => {
    const a = await seedMiniClinic(h.migrator);
    const b = await seedMiniClinic(h.migrator);
    await h.migrator.product.createMany({
      data: [
        product(a.tenantId, "FOOD3KG", { type: "FOOD", name: "อาหารเม็ด 3 กก.", defaultPriceSatang: 89000 }),
        product(a.tenantId, "VITA", { type: "SUPPLEMENT" }),
        product(a.tenantId, "VAX", { type: "VACCINE" }),
        product(a.tenantId, "GAUZE", { type: "CONSUMABLE" }),
        product(a.tenantId, "RX-SHAMPOO", { type: "RETAIL", requiresPrescription: true }),
        product(a.tenantId, "CTRL", { type: "SUPPLEMENT", isControlled: true }),
        product(a.tenantId, "OLD", { type: "RETAIL", isActive: false }),
        product(a.tenantId, "GONE", { type: "RETAIL", deletedAt: new Date() }),
        product(b.tenantId, "OTHER-CLINIC", { type: "FOOD" }),
      ],
    });

    const front = await loadStorefront(h.app, a.tenantId, "คลินิก A");

    expect(front.products.map((p) => p.code).sort()).toEqual(["FOOD3KG", "VITA"]);
    expect(front.products.find((p) => p.code === "FOOD3KG")).toEqual({
      code: "FOOD3KG",
      name: "อาหารเม็ด 3 กก.",
      type: "FOOD",
      category: null,
      priceSatang: 89000,
    });
    // fixture มียา Amoxicillin ที่ต้องมีใบสั่ง — ต้องไม่หลุดมา
    expect(front.products.some((p) => p.code === "AMX250")).toBe(false);
    expect(front.services.map((s) => s.code).sort()).toEqual(["BOARD-NIGHT", "CONSULT-OPD"]);
  });

  it("รวมกรงตามโซนและขนาด และอ่านเวลาทำการที่ผิดรูปแบบเป็น null", async () => {
    const f = await seedMiniClinic(h.migrator);
    await h.migrator.branch.update({
      where: { id: f.branchId },
      data: {
        addressLine: "123 ถนนสุขุมวิท",
        province: "กรุงเทพมหานคร",
        phone: " 02-000-0000 ",
        openTimeJson: { mon: { open: "09:00", close: "25:00" } },
      },
    });
    const kennel = async (code: string, size: "SMALL" | "CAT_CONDO", zone: string, isActive = true) =>
      h.migrator.resource.create({
        data: {
          tenantId: f.tenantId,
          branchId: f.branchId,
          type: "KENNEL",
          code,
          name: code,
          isActive,
          kennelProfile: { create: { tenantId: f.tenantId, size, zone } },
        },
      });
    await kennel("D1", "SMALL", "โซนสุนัข");
    await kennel("D2", "SMALL", "โซนสุนัข");
    await kennel("C1", "CAT_CONDO", "โซนแมว");
    await kennel("C2", "CAT_CONDO", "โซนแมว", false);

    const front = await loadStorefront(h.app, f.tenantId, "คลินิก");

    expect(front.branches).toEqual([
      { code: "BKK", name: "สาขาหลัก", address: "123 ถนนสุขุมวิท กรุงเทพมหานคร", phone: "02-000-0000", hours: null },
    ]);
    expect(front.kennels).toEqual(
      expect.arrayContaining([
        { zone: "โซนสุนัข", size: "SMALL", count: 2 },
        { zone: "โซนแมว", size: "CAT_CONDO", count: 1 },
      ]),
    );
    expect(front.kennels).toHaveLength(2);
  });
});
