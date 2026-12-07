"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { issueVaccinationCertificate, recordVaccination, recordVaccinationInputSchema } from "@/modules/clinical";
import { BusinessError } from "@/modules/shared";
import { getStaffContext } from "@/server/staff-context";

async function vaccinationFailure(err: unknown) {
  const t = await getTranslations("vaccines.errors");
  if (err instanceof BusinessError && t.has(err.code)) {
    return { ok: false as const, message: t(err.code) };
  }
  console.error(err);
  return { ok: false as const, message: t("generic") };
}

export async function recordVaccinationAction(branch: string, petId: string, form: FormData) {
  try {
    const ctx = await getStaffContext(branch);
    ctx.can("clinical:sign", ctx);
    const parsed = recordVaccinationInputSchema.safeParse({
      petId,
      productId: form.get("productId") || undefined,
      vaccineName: form.get("vaccineName") || undefined,
      vaccineType: form.get("vaccineType") || undefined,
      nextDueAt: form.get("nextDueAt") || undefined,
      requestId: form.get("requestId"),
    });
    if (!parsed.success) throw new BusinessError("ข้อมูลวัคซีนไม่ถูกต้อง", "VACCINATION_INVALID_INPUT");
    await recordVaccination(ctx, parsed.data);
    revalidatePath(`/${branch}/pets/${petId}`);
    revalidatePath(`/${branch}/vaccines`);
    return { ok: true as const };
  } catch (err) {
    return vaccinationFailure(err);
  }
}

const certificateInput = z.object({ petId: z.uuid(), vaccinationId: z.uuid() });

export async function issueVaccinationCertificateAction(branch: string, petId: string, vaccinationId: string) {
  try {
    const ctx = await getStaffContext(branch);
    ctx.can("clinical:sign", ctx);
    const parsed = certificateInput.safeParse({ petId, vaccinationId });
    if (!parsed.success) throw new BusinessError("ข้อมูลวัคซีนไม่ถูกต้อง", "VACCINATION_INVALID_INPUT");
    await issueVaccinationCertificate(ctx, parsed.data.vaccinationId, parsed.data.petId);
    revalidatePath(`/${branch}/pets/${petId}/vaccinations/${vaccinationId}`);
    return { ok: true as const };
  } catch (err) {
    return vaccinationFailure(err);
  }
}
