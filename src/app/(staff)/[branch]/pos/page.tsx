import { PageHeader } from "@/components/staff/ui";
import { ForbiddenScreen } from "@/components/staff/forbidden";
import {
  findOpenCashierShift,
  getBranchPromptPayId,
  getInvoice,
  listOpenCharges,
  listRecentInvoices,
} from "@/modules/billing";
import { searchProducts } from "@/modules/inventory";
import { ForbiddenError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { PosDesk } from "./desk";
import { ReceiptCard } from "./receipt";

export default async function PosPage({
  params,
  searchParams,
}: {
  params: Promise<{ branch: string }>;
  searchParams: Promise<{ invoice?: string }>;
}) {
  const { branch } = await params;
  const { invoice: invoiceId } = await searchParams;
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      if (invoiceId) {
        const invoice = await getInvoice(ctx, invoiceId);
        return { kind: "receipt" as const, invoice };
      }
      const [products, openCharges, recent, shift, promptPayId] = await Promise.all([
        searchProducts(ctx, ""),
        listOpenCharges(ctx),
        listRecentInvoices(ctx),
        findOpenCashierShift(ctx).catch(() => null),
        getBranchPromptPayId(ctx).catch(() => null),
      ]);
      return {
        kind: "desk" as const,
        products,
        openCharges,
        recent,
        cashShiftOpen: Boolean(shift),
        promptPayId,
      };
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return { kind: "forbidden" as const };
      }
      throw err;
    }
  });
  if (result.kind === "forbidden") {
    return <ForbiddenScreen title="ขายหน้าร้าน" hint="บัญชีนี้ยังไม่มีสิทธิ์คิดเงิน" />;
  }
  if (result.kind === "receipt") {
    return <ReceiptCard branch={branch} invoice={result.invoice} />;
  }
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ขายหน้าร้าน + ชำระเงิน"
        title="คิดเงินใบเดียวจบ"
        description="รายการค้างจากห้องตรวจ ยา ฝากเลี้ยง รวมกับของหน้าร้านได้ในบิลเดียวกัน"
      />
      <PosDesk
        branch={branch}
        products={result.products}
        openCharges={result.openCharges}
        recent={result.recent}
        cashShiftOpen={result.cashShiftOpen}
        promptPayId={result.promptPayId}
      />
    </div>
  );
}
