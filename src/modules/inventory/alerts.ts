import { Prisma } from "@prisma/client";
import { BusinessError, bangkokBusinessDate } from "@/modules/shared";
import type { AppContext } from "@/server/context";

export type ExpiryBand = "EXPIRED" | "WITHIN_30" | "WITHIN_60";

const DAY_MS = 86_400_000;

/** ระยะถึงวันหมดอายุนับเป็นวันตามปฏิทินไทย (วันหมดอายุ = วันสุดท้ายที่ยังใช้ได้) */
export function daysUntilExpiry(expiryDate: string, today: string): number {
  return Math.round((Date.parse(`${expiryDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
}

export function expiryBand(daysLeft: number): ExpiryBand | null {
  if (daysLeft < 0) return "EXPIRED";
  if (daysLeft <= 30) return "WITHIN_30";
  if (daysLeft <= 60) return "WITHIN_60";
  return null;
}

/**
 * แจ้งเตือนคลังของสาขาปัจจุบัน
 * - ของใกล้หมด: สินค้าที่ตั้งจุดสั่งซื้อไว้ และยอดรวมทุกล็อตที่ไม่กักกัน ≤ จุดสั่งซื้อ (รวมสินค้าที่ไม่มีของเลย)
 * - ล็อตใกล้หมดอายุ/หมดแล้ว ภายใน 60 วัน ที่ยังมีของเหลือ — เรียงจากหมดอายุก่อน (เข้ากับ FEFO)
 * อ่านอย่างเดียว ไม่แตะ ledger
 */
export async function getStockAlerts(ctx: AppContext, now: Date = new Date()) {
  ctx.can("inventory:read");
  if (!ctx.branchId) throw new BusinessError("ต้องระบุสาขา");
  const branchId = ctx.branchId;
  const today = bangkokBusinessDate(now);
  const horizon = new Date(Date.parse(`${today}T00:00:00Z`) + 60 * DAY_MS);

  return ctx.tx(async (tx) => {
    const watched = await tx.product.findMany({
      where: { isActive: true, deletedAt: null, reorderPointBase: { not: null } },
      select: { id: true, code: true, name: true, baseUnit: true, reorderPointBase: true, maxStockBase: true },
      orderBy: { name: "asc" },
    });
    const sums = watched.length
      ? await tx.stockOnHand.groupBy({
          by: ["productId"],
          where: {
            branchId,
            productId: { in: watched.map((p) => p.id) },
            lot: { isQuarantined: false },
          },
          _sum: { qtyBase: true },
        })
      : [];
    const onHandOf = new Map(sums.map((s) => [s.productId, s._sum.qtyBase ?? new Prisma.Decimal(0)]));

    const lowStock = watched
      .map((p) => {
        const onHand = onHandOf.get(p.id) ?? new Prisma.Decimal(0);
        const reorderPoint = p.reorderPointBase!;
        // เติมถึงระดับสูงสุดถ้าตั้งไว้ ไม่งั้นเติมให้กลับมาเท่าจุดสั่งซื้อสองเท่า
        const target = p.maxStockBase ?? reorderPoint.mul(2);
        const suggested = Prisma.Decimal.max(target.minus(onHand), 0);
        return {
          productId: p.id,
          productCode: p.code,
          productName: p.name,
          baseUnit: p.baseUnit,
          onHandBase: onHand.toString(),
          reorderPointBase: reorderPoint.toString(),
          suggestedOrderBase: suggested.toString(),
          isOut: onHand.lte(0),
          isLow: onHand.lte(reorderPoint),
        };
      })
      .filter((p) => p.isLow);

    const lots = await tx.stockOnHand.findMany({
      where: {
        branchId,
        qtyBase: { gt: 0 },
        lot: { isQuarantined: false, expiryDate: { not: null, lte: horizon } },
      },
      include: { lot: true, product: { select: { code: true, name: true, baseUnit: true } } },
      orderBy: { lot: { expiryDate: "asc" } },
    });

    const expiring = lots.flatMap((r) => {
      const expiryDate = r.lot.expiryDate!.toISOString().slice(0, 10);
      const daysLeft = daysUntilExpiry(expiryDate, today);
      const band = expiryBand(daysLeft);
      if (!band) return [];
      return [
        {
          lotId: r.lotId,
          lotNo: r.lot.lotNo,
          productCode: r.product.code,
          productName: r.product.name,
          baseUnit: r.product.baseUnit,
          qtyBase: r.qtyBase.toString(),
          expiryDate,
          daysLeft,
          band,
        },
      ];
    });

    return { today, lowStock, expiring };
  });
}
