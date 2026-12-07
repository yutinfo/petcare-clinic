import { ForbiddenScreen } from "@/components/staff/forbidden";
import { listStockOnHand, searchProducts } from "@/modules/inventory";
import { ForbiddenError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { InventoryDesk } from "./desk";

export default async function InventoryPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      const [stock, products] = await Promise.all([listStockOnHand(ctx), searchProducts(ctx, "")]);
      return { ok: true as const, stock, products };
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return { ok: false as const };
      }
      throw err;
    }
  });
  if (!result.ok) {
    return <ForbiddenScreen title="คลังสินค้า" hint="บัญชีนี้ยังไม่มีสิทธิ์ดูคลังสินค้า — ขอสิทธิ์จากผู้จัดการคลินิก" />;
  }
  const { stock, products } = result;
  return <InventoryDesk branch={branch} stock={stock} products={products} />;
}
