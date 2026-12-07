import { getMigrator } from "@/server/db/migrator";

const ACTIVE_TENANT_STATUSES = ["TRIAL", "ACTIVE"] as const;
const branchSelect = { id: true, code: true, name: true } as const;

export async function loadStaffClaims(
  userId: string,
  tenantSlug: string,
  session?: { tenantId: string; membershipId: string },
) {
  const membership = await getMigrator().membership.findFirst({
    relationLoadStrategy: "join",
    where: {
      id: session?.membershipId,
      tenantId: session?.tenantId,
      userId,
      status: "ACTIVE",
      user: { status: "ACTIVE" },
      tenant: { slug: tenantSlug, status: { in: [...ACTIVE_TENANT_STATUSES] } },
    },
    select: {
      id: true,
      tenantId: true,
      defaultBranchId: true,
      user: { select: { displayName: true } },
      tenant: {
        select: {
          slug: true,
          displayName: true,
          branches: { where: { isActive: true }, select: branchSelect },
        },
      },
      role: { select: { permissions: { select: { permissionKey: true } } } },
      branches: { select: { branchId: true } },
    },
  });
  if (!membership) return null;

  const branchIds = new Set(membership.branches.map((branch) => branch.branchId));
  const branches = membership.tenant.branches.filter((branch) => branchIds.has(branch.id));
  const defaultBranch = branches.find((branch) => branch.id === membership.defaultBranchId) ?? branches[0];
  if (!defaultBranch) return null;

  return {
    tenantId: membership.tenantId,
    tenantSlug: membership.tenant.slug,
    tenantName: membership.tenant.displayName,
    membershipId: membership.id,
    displayName: membership.user.displayName,
    defaultBranchCode: defaultBranch.code.toLowerCase(),
    permissions: membership.role.permissions.map((permission) => permission.permissionKey),
    branches,
  };
}

export async function loadOwnerClaims(
  userId: string,
  tenantSlug: string,
  session?: { tenantId: string; ownerId: string },
) {
  const db = getMigrator();
  const tenant = await db.tenant.findUnique({
    relationLoadStrategy: "join",
    where: { slug: tenantSlug, id: session?.tenantId, status: { in: [...ACTIVE_TENANT_STATUSES] } },
    select: {
      id: true,
      slug: true,
      displayName: true,
      branches: {
        where: { isActive: true },
        select: branchSelect,
        orderBy: [{ isHeadOffice: "desc" }, { code: "asc" }],
      },
    },
  });
  if (!tenant) return null;

  const owner = await db.owner.findUnique({
    relationLoadStrategy: "join",
    where: {
      userId,
      id: session?.ownerId,
      tenantId: tenant.id,
      deletedAt: null,
      user: { status: "ACTIVE" },
    },
    select: { id: true, user: { select: { displayName: true } } },
  });
  if (!owner?.user) return null;

  return {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantName: tenant.displayName,
    ownerId: owner.id,
    displayName: owner.user.displayName,
    defaultBranchCode: tenant.branches[0]?.code.toLowerCase(),
    branches: tenant.branches,
  };
}
