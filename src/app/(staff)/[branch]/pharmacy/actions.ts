"use server";

import { z } from "zod";
import { fail } from "@/lib/action-result";
import { parseActionInput, recordId } from "@/lib/action-input";
import { dispensePrescription } from "@/modules/pharmacy";
import { getStaffContext } from "@/server/staff-context";

const witnessShape = z
  .object({
    membershipId: recordId("เลือกพยานจากรายชื่อ"),
    password: z.string().min(1, "กรอกรหัสผ่านของพยาน").max(200, "รหัสผ่านยาวเกินไป"),
  })
  .optional();

export async function dispenseAction(branch: string, prescriptionId: string, witness?: unknown) {
  try {
    const ctx = await getStaffContext(branch);
    const id = parseActionInput(recordId("ใบสั่งยาไม่ถูกต้อง"), prescriptionId);
    const parsedWitness = parseActionInput(witnessShape, witness);
    const result = await dispensePrescription(ctx, { prescriptionId: id, witness: parsedWitness });
    return { ok: true as const, ...result };
  } catch (err) {
    return fail(err);
  }
}
