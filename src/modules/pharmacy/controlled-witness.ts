import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { BusinessError } from "@/modules/shared";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import type { AppContext } from "@/server/context";

export type DispenseWitness = { membershipId: string; password: string };

/** เดาได้ 5 ครั้งต่อพยาน 15 นาที เท่ากับเพดานล็อกอิน เพราะเป็นการยืนยันด้วยรหัสผ่านเดียวกัน */
export const WITNESS_ATTEMPT_MAX = 5;

/**
 * SEC-06: ก่อนจ่ายยาควบคุมตามใบสั่ง ผู้สั่งต้องมีเลขใบอนุญาต และต้องมีพยานที่เป็นเจ้าหน้าที่อีกคน
 * ของสาขาเดียวกันยืนยันด้วยรหัสผ่านของตัวเอง คืน membershipId ของพยานไปบันทึกใน Dispense
 */
export async function verifyControlledDispense(
  tx: Prisma.TransactionClient,
  ctx: AppContext,
  rx: { prescriberId: string; branchId: string },
  witness: DispenseWitness | undefined,
): Promise<string> {
  const prescriber = await tx.membership.findFirst({
    where: { id: rx.prescriberId },
    select: { licenseNo: true },
  });
  if (!prescriber?.licenseNo?.trim()) {
    throw new BusinessError(
      "ผู้สั่งยาควบคุมยังไม่มีเลขใบอนุญาตประกอบวิชาชีพในระบบ ให้ผู้จัดการเพิ่มก่อนจ่ายยา",
      "CONTROLLED_PRESCRIBER_LICENSE_REQUIRED",
    );
  }

  if (!witness?.membershipId || !witness.password) {
    throw new BusinessError("ยาควบคุมต้องมีพยานร่วมจ่าย", "CONTROLLED_WITNESS_REQUIRED");
  }
  const dispenserId = ctx.actor.membershipId ?? ctx.actor.userId;
  if (witness.membershipId === dispenserId) {
    throw new BusinessError("พยานต้องเป็นคนละคนกับผู้จ่ายยา", "CONTROLLED_WITNESS_SAME_PERSON");
  }

  if (!(await consumeRateLimit(`dispense-witness:${witness.membershipId}`, WITNESS_ATTEMPT_MAX))) {
    throw new BusinessError(
      "ยืนยันพยานผิดหลายครั้ง รอ 15 นาทีแล้วลองใหม่",
      "CONTROLLED_WITNESS_RATE_LIMITED",
    );
  }

  const member = await tx.membership.findFirst({
    where: {
      id: witness.membershipId,
      status: "ACTIVE",
      branches: { some: { branchId: rx.branchId } },
    },
    select: { id: true, userId: true, user: { select: { status: true, passwordHash: true } } },
  });
  const passwordOk =
    member?.user.status === "ACTIVE" &&
    member.user.passwordHash !== null &&
    member.userId !== ctx.actor.userId &&
    (await bcrypt.compare(witness.password, member.user.passwordHash));
  if (!member || !passwordOk) {
    throw new BusinessError("ยืนยันพยานไม่ผ่าน ตรวจชื่อพยานและรหัสผ่านอีกครั้ง", "CONTROLLED_WITNESS_INVALID");
  }
  return member.id;
}

/** รายชื่อเจ้าหน้าที่ที่เป็นพยานได้ในสาขานี้ (ไม่รวมผู้จ่ายเอง) */
export async function listWitnessCandidates(ctx: AppContext) {
  ctx.can("pharmacy:dispense");
  if (!ctx.branchId) throw new BusinessError("ต้องระบุสาขา");
  const branchId = ctx.branchId;
  const dispenserId = ctx.actor.membershipId ?? ctx.actor.userId;
  return ctx.tx(async (tx) => {
    const rows = await tx.membership.findMany({
      where: {
        status: "ACTIVE",
        id: { not: dispenserId },
        userId: { not: ctx.actor.userId },
        branches: { some: { branchId } },
        user: { status: "ACTIVE" },
      },
      select: { id: true, jobTitle: true, user: { select: { displayName: true } } },
      orderBy: { user: { displayName: "asc" } },
    });
    return rows.map((r) => ({ membershipId: r.id, name: r.user.displayName, jobTitle: r.jobTitle }));
  });
}
