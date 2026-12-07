import type { AppContext } from "@/server/context";

/** รหัสพร้อมเพย์ของสาขาปัจจุบัน สำหรับสร้าง QR ระบุยอดบนหน้า POS (null = ยังไม่ได้ตั้ง) */
export async function getBranchPromptPayId(ctx: AppContext): Promise<string | null> {
  ctx.can("billing:read");
  if (!ctx.branchId) return null;
  return ctx.tx(async (tx) => {
    const branch = await tx.branch.findUnique({
      where: { id: ctx.branchId! },
      select: { promptPayId: true },
    });
    return branch?.promptPayId ?? null;
  });
}
