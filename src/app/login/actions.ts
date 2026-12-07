"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { safeReturnPath } from "@/lib/safe-return-path";
import { signIn } from "@/server/auth/config";

export async function loginStaffAction(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const totp = String(formData.get("totp") ?? "").trim();
  if (!email || !password) {
    return { error: "credentialsRequired" as const };
  }
  try {
    await signIn("staff", { email, password, totp, redirectTo: safeReturnPath(formData.get("from")) });
  } catch (err) {
    if (err instanceof CredentialsSignin && err.code === "staff_totp_required") {
      return { error: "totpRequired" as const };
    }
    if (err instanceof AuthError) {
      return { error: "invalidCredentials" as const };
    }
    throw err;
  }
}
