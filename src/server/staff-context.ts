import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { UnauthenticatedError } from "@/modules/shared";
import { auth } from "@/server/auth/config";
import { loadStaffClaims } from "@/server/auth/claims";
import { createAppContext, type AppContext } from "@/server/context";
import { prisma } from "@/server/db/prisma";
import { tenantSlugFromHost } from "@/server/tenancy";

const getCurrentStaff = cache(async () => {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || user.kind !== "staff" || !user.tenantId || !user.membershipId) {
    throw new UnauthenticatedError();
  }

  const tenantSlug = tenantSlugFromHost((await headers()).get("host"));
  if (!tenantSlug || tenantSlug !== user.tenantSlug) throw new UnauthenticatedError();

  const claims = await loadStaffClaims(user.id, tenantSlug, {
    tenantId: user.tenantId,
    membershipId: user.membershipId,
  });
  if (!claims) throw new UnauthenticatedError();
  return { userId: user.id, claims };
});

export async function getStaffContext(branchCode: string): Promise<AppContext> {
  const { userId, claims } = await getCurrentStaff();
  const code = branchCode.toUpperCase();
  const branch = claims.branches.find((branch) => branch.code.toUpperCase() === code);
  if (!branch) throw new UnauthenticatedError();

  return createAppContext({
    db: prisma,
    tenantId: claims.tenantId,
    branchId: branch.id,
    actor: {
      userId,
      membershipId: claims.membershipId,
      displayName: claims.displayName,
      kind: "staff",
      permissions: new Set(claims.permissions),
      branchIds: new Set(claims.branches.map((branch) => branch.id)),
    },
  });
}

/**
 * โหลดข้อมูลของหน้าแบบต้องล็อกอิน — ถ้าเซสชันหมดให้ส่งไปหน้า login
 * แยกจาก JSX เพราะ React 19 compiler ห้ามสร้าง JSX ใน try/catch
 * (error ตอน render จับด้วย try/catch ไม่ได้ ต้องใช้ error boundary)
 */
export async function loadOrLogin<T>(load: () => Promise<T>, loginPath = "/login"): Promise<T> {
  try {
    return await load();
  } catch (err) {
    if (err instanceof UnauthenticatedError) redirect(loginPath);
    throw err;
  }
}
