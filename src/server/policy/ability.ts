import { ForbiddenError } from "@/modules/shared";
import type { AppContext } from "@/server/context";

type ActorLike = {
  kind: string;
  permissions: ReadonlySet<string>;
  branchIds: ReadonlySet<string>;
};

export type Resource = {
  branchId?: string | null;
};

function canReadAcrossBranches(actor: ActorLike): boolean {
  return actor.kind === "system" || actor.permissions.has("report:tenant");
}

export function branchReadFilter(actor: ActorLike) {
  return canReadAcrossBranches(actor) ? {} : { branchId: { in: [...actor.branchIds] } };
}

export function assertBranchWrite(
  ctx: Pick<AppContext, "branchId" | "can">,
  permission: string,
  branchId: string,
): void {
  if (branchId !== ctx.branchId) throw new ForbiddenError(permission);
  ctx.can(permission, { branchId });
}

export function buildAbility(actor: ActorLike) {
  return {
    can(permission: string, resource?: Resource): boolean {
      if (actor.kind === "system") return true;
      if (!actor.permissions.has(permission)) return false;
      if (!resource?.branchId || actor.branchIds.has(resource.branchId)) return true;
      const read = permission.endsWith(":read") || permission.startsWith("report:");
      return read && canReadAcrossBranches(actor);
    },
    assert(permission: string, resource?: Resource): void {
      if (!this.can(permission, resource)) {
        throw new ForbiddenError(permission);
      }
    },
  };
}
