"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { parseActionInput } from "@/lib/action-input";
import { BusinessError } from "@/modules/shared";
import { writeAuditLog } from "@/server/audit";
import {
  MFA_PENDING_COOKIE,
  beginMfaEnrollment,
  confirmMfaEnrollment,
  disableMfa,
  regenerateRecoveryCodes,
} from "@/server/auth/mfa";
import { getStaffContext } from "@/server/staff-context";

const branchOnlySchema = z.object({
  branch: z.string().trim().min(1).max(32),
});

const totpConfirmSchema = z.object({
  branch: z.string().trim().min(1).max(32),
  token: z.string().trim().regex(/^\d{6}$/, "กรุณากรอกรหัส 6 หลักจากแอปยืนยันตัวตน"),
});

const disableMfaSchema = z.object({
  branch: z.string().trim().min(1).max(32),
  token: z.string().trim().min(6, "กรุณากรอกรหัส 6 หลักหรือรหัสกู้คืน").max(16),
});

export type BeginMfaResult =
  | { ok: true; formattedSecret: string; qrDataUri: string }
  | { ok: false; error: string };

export type ConfirmMfaResult =
  | { ok: true; recoveryCodes: string[]; enabledAt: string }
  | { ok: false; error: string };

export type RegenerateCodesResult =
  | { ok: true; recoveryCodes: string[] }
  | { ok: false; error: string };

export type DisableMfaResult = { ok: true } | { ok: false; error: string };

function asActionError(err: unknown): { ok: false; error: string } {
  if (err instanceof BusinessError) {
    return { ok: false, error: err.message };
  }
  throw err;
}

export async function beginMfaEnrollmentAction(raw: unknown): Promise<BeginMfaResult> {
  try {
    const { branch } = parseActionInput(branchOnlySchema, raw);
    const ctx = await getStaffContext(branch);
    const enrollment = await beginMfaEnrollment(ctx.actor.userId);
    const cookieStore = await cookies();
    cookieStore.set(MFA_PENDING_COOKIE, enrollment.encryptedPendingSecret, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 600,
      path: "/",
    });
    return {
      ok: true,
      formattedSecret: enrollment.formattedSecret,
      qrDataUri: "data:image/svg+xml;utf8," + encodeURIComponent(enrollment.qrSvg),
    };
  } catch (err) {
    return asActionError(err);
  }
}

export async function cancelMfaEnrollmentAction(raw: unknown): Promise<{ ok: true }> {
  const { branch } = parseActionInput(branchOnlySchema, raw);
  await getStaffContext(branch);
  const cookieStore = await cookies();
  cookieStore.delete(MFA_PENDING_COOKIE);
  return { ok: true };
}

export async function confirmMfaEnrollmentAction(raw: unknown): Promise<ConfirmMfaResult> {
  try {
    const { branch, token } = parseActionInput(totpConfirmSchema, raw);
    const ctx = await getStaffContext(branch);
    const cookieStore = await cookies();
    const pending = cookieStore.get(MFA_PENDING_COOKIE)?.value;
    if (!pending) {
      return { ok: false, error: "คำขอตั้งค่า MFA หมดอายุหรือไม่ถูกต้อง กรุณาเริ่มใหม่" };
    }
    const { recoveryCodes, mfaEnabledAt } = await confirmMfaEnrollment(
      ctx.actor.userId,
      pending,
      token,
    );
    cookieStore.delete(MFA_PENDING_COOKIE);
    await ctx.tx((tx) =>
      writeAuditLog(tx, ctx, {
        action: "mfa.enabled",
        entityType: "User",
        entityId: ctx.actor.userId,
      }),
    );
    revalidatePath(`/${branch}/account/security`);
    return { ok: true, recoveryCodes, enabledAt: mfaEnabledAt.toISOString() };
  } catch (err) {
    return asActionError(err);
  }
}

export async function regenerateRecoveryCodesAction(raw: unknown): Promise<RegenerateCodesResult> {
  try {
    const { branch, token } = parseActionInput(totpConfirmSchema, raw);
    const ctx = await getStaffContext(branch);
    const { recoveryCodes } = await regenerateRecoveryCodes(ctx.actor.userId, token);
    await ctx.tx((tx) =>
      writeAuditLog(tx, ctx, {
        action: "mfa.recovery_codes_regenerated",
        entityType: "User",
        entityId: ctx.actor.userId,
      }),
    );
    revalidatePath(`/${branch}/account/security`);
    return { ok: true, recoveryCodes };
  } catch (err) {
    return asActionError(err);
  }
}

export async function disableMfaAction(raw: unknown): Promise<DisableMfaResult> {
  try {
    const { branch, token } = parseActionInput(disableMfaSchema, raw);
    const ctx = await getStaffContext(branch);
    await disableMfa(ctx.actor.userId, token);
    await ctx.tx((tx) =>
      writeAuditLog(tx, ctx, {
        action: "mfa.disabled",
        entityType: "User",
        entityId: ctx.actor.userId,
      }),
    );
    revalidatePath(`/${branch}/account/security`);
    return { ok: true };
  } catch (err) {
    return asActionError(err);
  }
}
