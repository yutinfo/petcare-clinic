import { PageHeader } from "@/components/staff/ui";
import { ForbiddenScreen } from "@/components/staff/forbidden";
import { findOpenCashierShift, listCreditableInvoices, listRecentCreditNotes } from "@/modules/billing";
import { ForbiddenError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { CreditDesk } from "./credit-desk";
import { ShiftDesk } from "./desk";

export default async function BillingPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      const canCredit = ctx.actor.permissions.has("billing:credit_note");
      const canReport = ctx.actor.permissions.has("report:financial");
      const shift = await findOpenCashierShift(ctx);
      const invoices = canCredit ? await listCreditableInvoices(ctx) : [];
      const recent = canCredit ? await listRecentCreditNotes(ctx) : [];
      return { ok: true as const, canCredit, canReport, shift, invoices, recent };
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return { ok: false as const };
      }
      throw err;
    }
  });
  if (!result.ok) {
    return <ForbiddenScreen title="กะเงินสด" hint="บัญชีนี้ยังไม่มีสิทธิ์เปิดหรือปิดกะ" />;
  }
  const { canCredit, canReport, shift, invoices, recent } = result;
  return (
    <div className="space-y-4">
      <ShiftDesk branch={branch} shift={shift} canReport={canReport} />
      {canCredit ? (
        <section className="space-y-4">
          <PageHeader
            eyebrow="ใบลดหนี้"
            title="ลดยอดบิลที่ออกแล้ว"
            description="ไม่แก้ตัวเลขบนใบกำกับเดิม คืนสินค้าเป็นรายการได้ และคืนเงินสดได้เมื่อเปิดกะอยู่"
          />
          <CreditDesk branch={branch} invoices={invoices} recent={recent} />
        </section>
      ) : null}
    </div>
  );
}
