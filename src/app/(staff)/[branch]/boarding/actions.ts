"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { fail } from "@/lib/action-result";
import { addCareLog, billStayNights, checkInStay, checkOutStay } from "@/modules/boarding";
import { BusinessError } from "@/modules/shared";
import { getStaffContext } from "@/server/staff-context";

const checkInSchema = z.object({
  petId: z.uuid(),
  kennelResourceId: z.uuid(),
  expectedOutAt: z.string().min(1),
  waiveVaccineReason: z.string().trim().max(1000).optional(),
});

export async function boardCheckInAction(branch: string, input: z.input<typeof checkInSchema>) {
  try {
    const ctx = await getStaffContext(branch);
    const parsed = checkInSchema.safeParse(input);
    if (!parsed.success) {
      const t = await getTranslations("vaccines");
      return { ok: false as const, message: t("invalidCheckIn") };
    }
    const stay = await checkInStay(ctx, parsed.data);
    return { ok: true as const, ...stay };
  } catch (err) {
    if (err instanceof BusinessError && err.code === "BOARDING_VACCINATION_REQUIRED") {
      const t = await getTranslations("vaccines");
      return { ok: false as const, message: t("boardingRequired") };
    }
    return fail(err);
  }
}

export async function boardCheckOutAction(branch: string, stayId: string) {
  try {
    const ctx = await getStaffContext(branch);
    await checkOutStay(ctx, stayId);
    return { ok: true as const };
  } catch (err) {
    return fail(err);
  }
}

export async function careLogAction(branch: string, stayId: string, type: "FEED" | "WATER" | "WALK" | "OBSERVATION") {
  try {
    const ctx = await getStaffContext(branch);
    await addCareLog(ctx, { stayId, type });
    return { ok: true as const };
  } catch (err) {
    return fail(err);
  }
}

export async function billNightsAction(branch: string, stayId: string) {
  try {
    const ctx = await getStaffContext(branch);
    const result = await billStayNights(ctx, stayId);
    return { ok: true as const, ...result };
  } catch (err) {
    return fail(err);
  }
}
