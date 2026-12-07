import { toCsvText } from "@/lib/csv";
import { monthBounds } from "@/modules/inventory";
import { BusinessError, formatThaiDate, satangToBahtString, toBuddhistYear } from "@/modules/shared";
import type { AppContext } from "@/server/context";

/**
 * รายงานภาษีขายรายเดือนของสาขา (ใช้ประกอบ ภ.พ.30)
 * - ใบกำกับภาษีเต็มรูป/อย่างย่อที่ออกในเดือน เรียงตามวันที่และเลขที่
 * - ใบที่ยกเลิกยังต้องอยู่ในรายงาน (ยอดเป็นศูนย์) เพื่อให้เลขที่เอกสารต่อเนื่องไม่ขาดช่วง
 * - ใบลดหนี้ที่ออกในเดือนเป็นรายการติดลบ
 * อ่านตัวเลขที่บันทึกไว้ตอนออกเอกสารตรง ๆ ไม่คำนวณ VAT ใหม่ (AGENTS.md §3 ข้อ 2–3)
 */

export type SalesTaxRow = {
  kind: "INVOICE" | "CREDIT_NOTE";
  date: string; // YYYY-MM-DD เวลาไทย
  number: string;
  refNumber: string | null; // ใบลดหนี้อ้างใบกำกับเดิม
  docType: string;
  buyerName: string;
  buyerTaxId: string | null;
  buyerBranchCode: string | null;
  voided: boolean;
  baseSatang: number; // มูลค่าที่ต้องเสียภาษี
  vatSatang: number;
  exemptSatang: number;
  totalSatang: number;
};

export type SalesTaxTotals = Pick<SalesTaxRow, "baseSatang" | "vatSatang" | "exemptSatang" | "totalSatang">;

export function sumSalesTax(rows: SalesTaxRow[]): SalesTaxTotals {
  return rows.reduce(
    (acc, r) => ({
      baseSatang: acc.baseSatang + r.baseSatang,
      vatSatang: acc.vatSatang + r.vatSatang,
      exemptSatang: acc.exemptSatang + r.exemptSatang,
      totalSatang: acc.totalSatang + r.totalSatang,
    }),
    { baseSatang: 0, vatSatang: 0, exemptSatang: 0, totalSatang: 0 },
  );
}

const bangkokDate = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

export async function getSalesTaxReport(ctx: AppContext, yearMonth: string) {
  ctx.can("report:financial");
  if (!ctx.branchId) throw new BusinessError("ต้องระบุสาขา");
  const branchId = ctx.branchId;
  const { start, end, month } = monthBounds(yearMonth);

  return ctx.tx(async (tx) => {
    const [branch, taxProfile, invoices, creditNotes] = await Promise.all([
      tx.branch.findUnique({ where: { id: branchId }, select: { code: true, name: true, taxBranchCode: true } }),
      tx.taxProfile.findFirst({ where: { branchId }, select: { sellerName: true, taxId: true, isVatRegistered: true } }),
      tx.invoice.findMany({
        where: {
          branchId,
          docType: { in: ["FULL_TAX_INVOICE", "ABBREVIATED_TAX_INVOICE"] },
          status: { not: "DRAFT" },
          issuedAt: { gte: start, lt: end },
        },
        orderBy: [{ issuedAt: "asc" }, { number: "asc" }],
      }),
      tx.creditNote.findMany({
        where: { branchId, issuedAt: { gte: start, lt: end } },
        include: { invoice: { select: { number: true, docType: true, buyerName: true, buyerTaxId: true, buyerBranchCode: true } } },
        orderBy: [{ issuedAt: "asc" }, { number: "asc" }],
      }),
    ]);

    const invoiceRows: SalesTaxRow[] = invoices.map((inv) => {
      const voided = inv.status === "VOID";
      return {
        kind: "INVOICE",
        date: bangkokDate(inv.issuedAt!),
        number: inv.number,
        refNumber: null,
        docType: inv.docType,
        buyerName: inv.buyerName,
        buyerTaxId: inv.buyerTaxId,
        buyerBranchCode: inv.buyerBranchCode,
        voided,
        baseSatang: voided ? 0 : inv.vatBaseSatang,
        vatSatang: voided ? 0 : inv.vatSatang,
        exemptSatang: voided ? 0 : inv.exemptSatang,
        totalSatang: voided ? 0 : inv.grandTotalSatang,
      };
    });

    // ยอดใบลดหนี้เป็นยอดรวม VAT แล้ว — ฐานภาษี = ยอดลด − VAT ของใบนั้น
    const creditRows: SalesTaxRow[] = creditNotes.map((cn) => ({
      kind: "CREDIT_NOTE",
      date: bangkokDate(cn.issuedAt),
      number: cn.number,
      refNumber: cn.invoice.number,
      docType: "CREDIT_NOTE",
      buyerName: cn.invoice.buyerName,
      buyerTaxId: cn.invoice.buyerTaxId,
      buyerBranchCode: cn.invoice.buyerBranchCode,
      voided: false,
      baseSatang: -(cn.differenceSatang - cn.vatSatang),
      vatSatang: -cn.vatSatang,
      exemptSatang: 0,
      totalSatang: -cn.differenceSatang,
    }));

    const rows = [...invoiceRows, ...creditRows].sort(
      (a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number),
    );

    return {
      yearMonth,
      periodLabel: `${String(month).padStart(2, "0")}/${toBuddhistYear(start)}`,
      seller: {
        name: taxProfile?.sellerName ?? branch?.name ?? "",
        taxId: taxProfile?.taxId ?? null,
        isVatRegistered: taxProfile?.isVatRegistered ?? false,
        branchCode: branch?.taxBranchCode ?? "00000",
        branchName: branch?.name ?? "",
      },
      rows,
      totals: sumSalesTax(rows),
      invoiceCount: invoiceRows.length,
      voidCount: invoiceRows.filter((r) => r.voided).length,
      creditNoteCount: creditRows.length,
    };
  });
}

type SalesTaxReport = Awaited<ReturnType<typeof getSalesTaxReport>>;

const baht = (satang: number) => satangToBahtString(satang);

/** CSV สำหรับส่งผู้ทำบัญชี — ตัวเลขเป็นบาททศนิยม 2 ตำแหน่ง ไม่มีจุลภาคคั่นหลักพัน เพื่อให้ Excel คำนวณต่อได้ */
export function salesTaxCsv(report: SalesTaxReport): string {
  const header = [
    "ลำดับ",
    "วันที่",
    "เลขที่เอกสาร",
    "อ้างอิงใบกำกับ",
    "ชื่อผู้ซื้อ",
    "เลขประจำตัวผู้เสียภาษีผู้ซื้อ",
    "สาขาผู้ซื้อ",
    "มูลค่าสินค้า/บริการ",
    "ภาษีมูลค่าเพิ่ม",
    "มูลค่าที่ได้รับยกเว้น",
    "จำนวนเงินรวม",
    "หมายเหตุ",
  ];
  const rows = report.rows.map((r, i) => [
    i + 1,
    formatThaiDate(new Date(`${r.date}T12:00:00+07:00`)),
    r.number,
    r.refNumber ?? "",
    r.buyerName,
    r.buyerTaxId ?? "",
    r.buyerBranchCode ?? "",
    baht(r.baseSatang),
    baht(r.vatSatang),
    baht(r.exemptSatang),
    baht(r.totalSatang),
    r.voided ? "ยกเลิก" : r.kind === "CREDIT_NOTE" ? "ใบลดหนี้" : "",
  ]);
  const t = report.totals;
  return toCsvText([
    [`รายงานภาษีขาย เดือนภาษี ${report.periodLabel}`],
    [`ผู้ประกอบการ ${report.seller.name}`, `เลขประจำตัวผู้เสียภาษี ${report.seller.taxId ?? "-"}`, `สาขา ${report.seller.branchCode}`],
    [],
    header,
    ...rows,
    [],
    ["", "", "", "", "รวม", "", "", baht(t.baseSatang), baht(t.vatSatang), baht(t.exemptSatang), baht(t.totalSatang), ""],
  ]);
}
