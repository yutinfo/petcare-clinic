import { beforeAll, describe, expect, it } from "vitest";
import { getSalesTaxReport, salesTaxCsv } from "./sales-tax";
import { getPgHarness, type PgHarness } from "@/test/pg-harness";
import { seedMiniClinic, staffContext } from "@/test/clinic-fixture";

let h: PgHarness;

beforeAll(async () => {
  h = await getPgHarness();
});

type Fixture = Awaited<ReturnType<typeof seedMiniClinic>>;

function invoice(
  f: Fixture,
  input: { number: string; issuedAt: string; status: "ISSUED" | "PAID" | "VOID"; base: number; vat: number; docType?: "FULL_TAX_INVOICE" | "ABBREVIATED_TAX_INVOICE" | "RECEIPT"; buyerName?: string },
) {
  return h.migrator.invoice.create({
    data: {
      tenantId: f.tenantId,
      branchId: f.branchId,
      docType: input.docType ?? "ABBREVIATED_TAX_INVOICE",
      number: input.number,
      ownerId: f.owner.id,
      status: input.status,
      issuedAt: new Date(input.issuedAt),
      buyerName: input.buyerName ?? "แพร",
      buyerAddress: input.docType === "FULL_TAX_INVOICE" ? "99 ถนนสุขุมวิท กรุงเทพฯ" : null,
      buyerTaxId: input.docType === "FULL_TAX_INVOICE" ? "0105556000001" : null,
      sellerName: "คลินิกทดสอบ",
      vatBaseSatang: input.base,
      vatSatang: input.vat,
      subtotalSatang: input.base + input.vat,
      grandTotalSatang: input.base + input.vat,
      balanceSatang: 0,
      ...(input.status === "VOID" ? { voidedAt: new Date(input.issuedAt), voidReason: "พิมพ์ผิด" } : {}),
    },
  });
}

describe("รายงานภาษีขาย", () => {
  it("รวมใบกำกับในเดือนตามเวลาไทย ใบยกเลิกยอดศูนย์ ใบลดหนี้ติดลบ ไม่รวมใบเสร็จและเดือนอื่น", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f);

    const first = await invoice(f, { number: "ABB-BKK-2569-000001", issuedAt: "2026-11-01T00:30:00+07:00", status: "PAID", base: 10000, vat: 700 });
    await invoice(f, { number: "ABB-BKK-2569-000002", issuedAt: "2026-11-15T10:00:00+07:00", status: "VOID", base: 5000, vat: 350 });
    await invoice(f, { number: "INV-BKK-2569-000001", issuedAt: "2026-11-20T10:00:00+07:00", status: "ISSUED", base: 20000, vat: 1400, docType: "FULL_TAX_INVOICE", buyerName: "=HYPERLINK(\"x\")" });
    // 31 ต.ค. 23:30 น. เวลาไทย ยังเป็นเดือนตุลาคม แม้ใน UTC จะเป็น 31 ต.ค. 16:30
    await invoice(f, { number: "ABB-BKK-2569-000000", issuedAt: "2026-10-31T23:30:00+07:00", status: "PAID", base: 999, vat: 70 });
    await invoice(f, { number: "REC-BKK-2569-000001", issuedAt: "2026-11-10T10:00:00+07:00", status: "PAID", base: 4000, vat: 0, docType: "RECEIPT" });
    await h.migrator.creditNote.create({
      data: {
        tenantId: f.tenantId,
        branchId: f.branchId,
        number: "CN-BKK-2569-000001",
        invoiceId: first.id,
        reasonCode: "PRICE_ERROR",
        reason: "คิดราคาผิด",
        originalAmountSatang: 10700,
        correctAmountSatang: 5350,
        differenceSatang: 5350,
        vatSatang: 350,
        issuedAt: new Date("2026-11-30T23:59:00+07:00"),
        issuedById: f.actorId,
      },
    });

    const report = await getSalesTaxReport(ctx, "2026-11");

    expect(report.periodLabel).toBe("11/2569");
    expect(report.rows.map((r) => [r.number, r.voided, r.totalSatang])).toEqual([
      ["ABB-BKK-2569-000001", false, 10700],
      ["ABB-BKK-2569-000002", true, 0],
      ["INV-BKK-2569-000001", false, 21400],
      ["CN-BKK-2569-000001", false, -5350],
    ]);
    expect(report.rows[3]).toMatchObject({ refNumber: "ABB-BKK-2569-000001", baseSatang: -5000, vatSatang: -350 });
    expect(report.totals).toEqual({ baseSatang: 25000, vatSatang: 1750, exemptSatang: 0, totalSatang: 26750 });
    expect(report).toMatchObject({ invoiceCount: 3, voidCount: 1, creditNoteCount: 1 });

    const csv = salesTaxCsv(report);
    expect(csv).toContain("-53.50");
    expect(csv).toContain(",267.50,");
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it("ต้องมีสิทธิ์รายงานการเงิน", async () => {
    const f = await seedMiniClinic(h.migrator);
    const ctx = staffContext(h.app, f, ["billing:read"]);
    await expect(getSalesTaxReport(ctx, "2026-11")).rejects.toThrow();
  });
});
