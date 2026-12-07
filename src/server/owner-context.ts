import { cache } from "react";
import { headers } from "next/headers";
import { UnauthenticatedError } from "@/modules/shared";
import { auth } from "@/server/auth/config";
import { loadOwnerClaims } from "@/server/auth/claims";
import { createAppContext, type AppContext } from "@/server/context";
import { prisma } from "@/server/db/prisma";
import { tenantSlugFromHost } from "@/server/tenancy";

export const getOwnerContext = cache(async (): Promise<AppContext> => {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || user.kind !== "owner" || !user.tenantId || !user.ownerId) {
    throw new UnauthenticatedError();
  }

  const tenantSlug = tenantSlugFromHost((await headers()).get("host"));
  if (!tenantSlug || tenantSlug !== user.tenantSlug) throw new UnauthenticatedError();

  const claims = await loadOwnerClaims(user.id, tenantSlug, {
    tenantId: user.tenantId,
    ownerId: user.ownerId,
  });
  if (!claims) throw new UnauthenticatedError();

  return createAppContext({
    db: prisma,
    tenantId: claims.tenantId,
    branchId: claims.branches[0]?.id ?? null,
    actor: {
      userId: user.id,
      membershipId: null,
      displayName: claims.displayName,
      kind: "owner",
      permissions: new Set(),
      branchIds: new Set(claims.branches.map((branch) => branch.id)),
    },
  });
});