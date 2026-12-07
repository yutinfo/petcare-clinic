"use server";

import { z } from "zod";
import { fail } from "@/lib/action-result";
import { parseActionInput, qtyText, recordId } from "@/lib/action-input";
import { receiveStock } from "@/modules/inventory";
import { getStaffContext } from "@/server/staff-context";

const receiveSchema = z.object({
  productId: recordId("ไม่พบสินค้า"),
  qty: qtyText("จำนวนรับเข้าไม่ถูกต้อง"),
  lotNo: z.string().trim().min(1, "ระบุเลขล็อต").max(60, "เลขล็อตยาวเกิน 60 ตัวอักษร"),
  expiryDate: z.iso.date("วันหมดอายุไม่ถูกต้อง").optional(),
});

export async function receiveAction(
  branch: string,
  input: { productId: string; qty: string; lotNo: string; expiryDate?: string },
) {
  try {
    const ctx = await getStaffContext(branch);
    const result = await receiveStock(ctx, parseActionInput(receiveSchema, input));
    return { ok: true as const, ...result };
  } catch (err) {
    return fail(err);
  }
}
