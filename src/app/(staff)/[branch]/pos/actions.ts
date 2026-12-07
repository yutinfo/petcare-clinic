"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { addPosLine, checkoutOwner, issueInvoiceFromCharges } from "@/modules/billing";
import { fail, isRedirectError } from "@/lib/action-result";
import { parseActionInput, paymentMethodSchema, qtyText, recordId } from "@/lib/action-input";
import { getStaffContext } from "@/server/staff-context";

const posLineSchema = z.object({
  ownerId: recordId("ไม่พบลูกค้า"),
  productId: recordId("ไม่พบสินค้า"),
  qty: qtyText("จำนวนไม่ถูกต้อง"),
  petId: recordId("ไม่พบสัตว์").optional(),
});

export async function addPosLineAction(
  branch: string,
  input: { ownerId: string; productId: string; qty: string; petId?: string },
) {
  try {
    const ctx = await getStaffContext(branch);
    const result = await addPosLine(ctx, parseActionInput(posLineSchema, input));
    return { ok: true as const, ...result };
  } catch (err) {
    return fail(err);
  }
}

export async function checkoutAction(branch: string, ownerId: string, method: "CASH" | "PROMPTPAY" | "CREDIT_CARD") {
  try {
    const ctx = await getStaffContext(branch);
    const invoice = await checkoutOwner(
      ctx,
      parseActionInput(recordId("ไม่พบลูกค้า"), ownerId),
      parseActionInput(paymentMethodSchema, method),
    );
    redirect(`/${branch}/pos?invoice=${invoice.id}`);
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return fail(err);
  }
}

export async function paySelectedAction(
  branch: string,
  chargeIds: string[],
  method: "CASH" | "PROMPTPAY" | "CREDIT_CARD",
) {
  try {
    const ctx = await getStaffContext(branch);
    const invoice = await issueInvoiceFromCharges(ctx, {
      chargeIds: parseActionInput(
        z.array(recordId("ไม่พบรายการค่าใช้จ่าย")).min(1, "เลือกรายการที่จะชำระ").max(200),
        chargeIds,
      ),
      method: parseActionInput(paymentMethodSchema, method),
    });
    redirect(`/${branch}/pos?invoice=${invoice.id}`);
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return fail(err);
  }
}
