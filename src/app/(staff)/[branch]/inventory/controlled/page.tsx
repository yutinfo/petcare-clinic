import { ForbiddenScreen } from "@/components/staff/forbidden";
import { getControlledRegister, listControlledProducts } from "@/modules/inventory";
import { bangkokBusinessDate, ForbiddenError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { ControlledRegisterDesk } from "./desk";

export default async function ControlledRegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ branch: string }>;
  searchParams: Promise<{ productId?: string; month?: string }>;
}) {
  const { branch } = await params;
  const { productId, month } = await searchParams;
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      const products = await listControlledProducts(ctx);
      const yearMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : bangkokBusinessDate().slice(0, 7);
      const selected = productId && products.some((p) => p.id === productId) ? productId : products[0]?.id;
      const report = selected ? await getControlledRegister(ctx, { productId: selected, yearMonth }) : null;
      return { ok: true as const, products, yearMonth, selected, report };
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return { ok: false as const };
      }
      throw err;
    }
  });
  if (!result.ok) {
    return (
      <ForbiddenScreen title="ทะเบียนยาควบคุม" hint="บัญชีนี้ยังไม่มีสิทธิ์ดูทะเบียนยาควบคุม — ขอสิทธิ์จากผู้จัดการคลินิก" />
    );
  }
  const { products, yearMonth, selected, report } = result;
  return (
    <ControlledRegisterDesk
      branch={branch}
      products={products}
      yearMonth={yearMonth}
      productId={selected ?? ""}
      report={report}
    />
  );
}
