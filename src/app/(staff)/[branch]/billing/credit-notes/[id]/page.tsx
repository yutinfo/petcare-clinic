import { ForbiddenScreen } from "@/components/staff/forbidden";
import { getCreditNote } from "@/modules/billing";
import { BusinessError, ForbiddenError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { CreditNotePrint } from "../../credit-note-print";

export default async function CreditNotePage({
  params,
}: {
  params: Promise<{ branch: string; id: string }>;
}) {
  const { branch, id } = await params;
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      const note = await getCreditNote(ctx, id);
      return { ok: true as const, note };
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return { ok: false as const, hint: "บัญชีนี้ยังดูเอกสารการเงินไม่ได้" };
      }
      if (err instanceof BusinessError) {
        return { ok: false as const, hint: err.message };
      }
      throw err;
    }
  });
  if (!result.ok) {
    return <ForbiddenScreen title="ใบลดหนี้" hint={result.hint} />;
  }
  return <CreditNotePrint branch={branch} note={result.note} />;
}
