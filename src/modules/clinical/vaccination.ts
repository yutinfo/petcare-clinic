import { Prisma } from "@prisma/client";
import { z } from "zod";
import { insertChargeItem } from "@/modules/billing";
import { consumeFefo, sellableOnHandWhere } from "@/modules/inventory";
import { bangkokBusinessDate, buddhistYearPeriod, BusinessError } from "@/modules/shared";
import { formatDocumentNumber, nextDocumentNumber } from "@/modules/tax";
import { writeAuditLog } from "@/server/audit";
import type { AppContext } from "@/server/context";
import { assertBranchWrite, branchReadFilter } from "@/server/policy/ability";

export const recordVaccinationInputSchema = z.object({
  petId: z.uuid(),
  productId: z.uuid().optional(),
  vaccineName: z.string().trim().min(1).max(200).optional(),
  vaccineType: z.string().trim().min(1).max(80).optional(),
  encounterId: z.uuid().optional(),
  administeredAt: z.union([z.date(), z.iso.datetime({ offset: true }).transform((value) => new Date(value))]).optional(),
  nextDueAt: z.iso.date().optional(),
  injectionSite: z.string().trim().max(200).optional(),
  note: z.string().trim().max(2000).optional(),
  chargeSatang: z.number().int().min(0).max(2_147_483_647).optional(),
  requestId: z.uuid().optional(),
}).refine((input) => input.productId || input.vaccineName);

export async function listVaccineProducts(ctx: AppContext) {
  ctx.can("clinical:sign");
  const branchId = ctx.branchId;
  if (!branchId) throw new BusinessError("ต้องระบุสาขา");
  assertBranchWrite(ctx, "clinical:sign", branchId);
  return ctx.tx((tx) => tx.product.findMany({
    where: {
      tenantId: ctx.tenantId,
      type: "VACCINE",
      isActive: true,
      deletedAt: null,
      onHand: { some: sellableOnHandWhere({ tenantId: ctx.tenantId, branchId, minimumQtyBase: new Prisma.Decimal(1) }) },
    },
    select: { id: true, name: true, defaultPriceSatang: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  }));
}

export async function recordVaccination(ctx: AppContext, input: z.input<typeof recordVaccinationInputSchema>) {
  ctx.can("clinical:sign");
  const branchId = ctx.branchId;
  if (!branchId) throw new BusinessError("ต้องระบุสาขา");
  assertBranchWrite(ctx, "clinical:sign", branchId);
  const parsed = recordVaccinationInputSchema.safeParse(input);
  if (!parsed.success) throw new BusinessError("ข้อมูลวัคซีนไม่ถูกต้อง", "VACCINATION_INVALID_INPUT");
  const data = parsed.data;
  const now = new Date();
  const administeredAt = data.administeredAt ?? now;
  if (administeredAt > now) throw new BusinessError("วันที่ฉีดวัคซีนอยู่ในอนาคต", "VACCINATION_FUTURE_DATE");
  if (data.nextDueAt && data.nextDueAt < bangkokBusinessDate(administeredAt)) {
    throw new BusinessError("วันนัดถัดไปต้องไม่ก่อนวันที่ฉีดวัคซีน", "VACCINATION_DUE_BEFORE_ADMINISTERED");
  }

  return ctx.tx(async (tx) => {
    const performedById = ctx.actor.membershipId ?? ctx.actor.userId;
    if (data.requestId) {
      // ล็อกคำขอก่อนอ่าน เพื่อให้การส่งซ้ำคืนรายการเดิมแม้คำขอแรกยังตัดสต็อกอยู่
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${data.requestId}, 0))`;
      const existing = await tx.vaccination.findFirst({ where: { id: data.requestId, tenantId: ctx.tenantId } });
      if (existing) {
        assertBranchWrite(ctx, "clinical:sign", existing.branchId);
        if (existing.petId !== data.petId || existing.administeredById !== performedById) {
          throw new BusinessError("เลขคำขอบันทึกวัคซีนถูกใช้แล้ว", "VACCINATION_DUPLICATE_REQUEST");
        }
        return existing;
      }
    }

    const pet = await tx.pet.findFirst({
      where: { id: data.petId, tenantId: ctx.tenantId, deletedAt: null },
      select: { id: true, ownerId: true },
    });
    if (!pet) throw new BusinessError("ไม่พบสัตว์ในคลินิก", "VACCINATION_PET_NOT_FOUND");
    if (data.encounterId) {
      const encounter = await tx.encounter.findFirst({
        where: { id: data.encounterId, tenantId: ctx.tenantId, petId: pet.id, branchId },
        select: { id: true },
      });
      if (!encounter) throw new BusinessError("ไม่พบเคสของสัตว์ตัวนี้ในสาขา", "VACCINATION_ENCOUNTER_NOT_FOUND");
    }

    const product = data.productId ? await tx.product.findFirst({
      where: { id: data.productId, tenantId: ctx.tenantId, type: "VACCINE", isActive: true, deletedAt: null },
    }) : null;
    if (data.productId && !product) throw new BusinessError("ไม่พบสินค้าวัคซีนที่ใช้งานได้", "VACCINATION_PRODUCT_NOT_FOUND");
    const vaccineName = product?.name ?? data.vaccineName;
    if (!vaccineName) throw new BusinessError("ต้องระบุชื่อวัคซีน", "VACCINATION_INVALID_INPUT");

    const service = !product && data.chargeSatang !== undefined ? await tx.serviceItem.findFirst({
      where: { tenantId: ctx.tenantId, code: "VAX-ADMIN", category: "VACCINE", isActive: true },
    }) : null;
    if (!product && data.chargeSatang !== undefined && !service) {
      throw new BusinessError("ตั้งค่าบริการ VAX-ADMIN และรหัสภาษีก่อนคิดค่าวัคซีนนอกคลัง");
    }

    const id = data.requestId ?? crypto.randomUUID();
    // ประวัติวัคซีนเก็บเลขล็อตเดียว จึงต้องจ่ายครบหนึ่งโดสจากล็อตเดียว
    const [lot] = product ? await consumeFefo(tx, {
      tenantId: ctx.tenantId,
      branchId,
      productId: product.id,
      qtyBase: new Prisma.Decimal(1),
      type: "DISPENSE",
      refType: "VACCINATION",
      refId: id,
      performedById,
      singleLot: true,
    }) : [];

    const vaccination = await tx.vaccination.create({
      data: {
        id,
        tenantId: ctx.tenantId,
        branchId,
        petId: pet.id,
        encounterId: data.encounterId,
        productId: product?.id,
        vaccineName,
        vaccineType: data.vaccineType,
        lotNo: lot?.lotNo,
        expiryDate: lot?.expiryDate,
        administeredAt,
        administeredById: performedById,
        nextDueAt: data.nextDueAt ? new Date(`${data.nextDueAt}T00:00:00Z`) : undefined,
        injectionSite: data.injectionSite,
        note: data.note,
      },
    });

    const charge = product ?? service;
    const unitPriceSatang = product?.defaultPriceSatang ?? data.chargeSatang;
    if (charge && unitPriceSatang !== undefined) {
      if (unitPriceSatang < 0) throw new BusinessError("ราคาวัคซีนติดลบ", "VACCINATION_INVALID_PRICE");
      await insertChargeItem(tx, ctx.tenantId, branchId, ctx.actor.membershipId, {
        ownerId: pet.ownerId,
        petId: pet.id,
        sourceType: data.encounterId ? "ENCOUNTER" : "MANUAL",
        encounterId: data.encounterId,
        itemType: product ? "PRODUCT" : "SERVICE",
        productId: product?.id,
        serviceItemId: service?.id,
        description: vaccineName,
        qty: 1,
        unitName: product?.baseUnit,
        unitPriceSatang,
        taxCode: charge.taxCode,
      });
    }

    await writeAuditLog(tx, ctx, {
      action: "vaccination.recorded",
      entityType: "Vaccination",
      entityId: id,
      after: { petId: pet.id, productId: product?.id ?? null, lotNo: lot?.lotNo ?? null },
    });
    ctx.emit("vaccination.recorded", { vaccinationId: id, petId: pet.id });
    return vaccination;
  });
}

async function loadCertificate(tx: Prisma.TransactionClient, where: Prisma.VaccinationWhereInput, tenantId: string) {
  const vaccination = await tx.vaccination.findFirst({
    where: { ...where, tenantId },
    include: { pet: { select: {
      name: true,
      sex: true,
      birthDate: true,
      microchipNo: true,
      species: { select: { nameTh: true } },
      breed: { select: { nameTh: true } },
      owner: { select: { id: true, firstName: true, lastName: true } },
    } } },
  });
  if (!vaccination) throw new BusinessError("ไม่พบประวัติวัคซีน", "VACCINATION_NOT_FOUND");
  const [clinic, branch, administrator] = await Promise.all([
    tx.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { displayName: true } }),
    tx.branch.findFirstOrThrow({
      where: { id: vaccination.branchId, tenantId },
      select: { id: true, name: true, code: true },
    }),
    vaccination.administeredById ? tx.membership.findFirst({
      where: { id: vaccination.administeredById, tenantId },
      select: { licenseNo: true, user: { select: { displayName: true } } },
    }) : null,
  ]);
  return { vaccination, clinic, branch, administrator };
}

export async function getVaccinationCertificate(ctx: AppContext, vaccinationId: string, petId: string) {
  ctx.can("patient:read");
  return ctx.tx((tx) => loadCertificate(tx, { id: vaccinationId, petId, ...branchReadFilter(ctx.actor) }, ctx.tenantId));
}

export async function issueVaccinationCertificate(ctx: AppContext, vaccinationId: string, petId?: string) {
  ctx.can("clinical:sign");
  const branchId = ctx.branchId;
  if (!branchId) throw new BusinessError("ต้องระบุสาขา");
  assertBranchWrite(ctx, "clinical:sign", branchId);
  return ctx.tx(async (tx) => {
    // ล็อกวัคซีนก่อนอ่านเลขเดิม เพื่อให้การออกพร้อมกันจองเลขเพียงครั้งเดียว
    const [locked] = await tx.$queryRaw<{ pet_id: string }[]>`
      SELECT pet_id FROM "Vaccination"
      WHERE id = ${vaccinationId}::uuid AND tenant_id = ${ctx.tenantId}::uuid AND branch_id = ${branchId}::uuid
      FOR UPDATE`;
    if (!locked || (petId && locked.pet_id !== petId)) {
      throw new BusinessError("ไม่พบประวัติวัคซีนในสาขา", "VACCINATION_NOT_FOUND");
    }
    const data = await loadCertificate(tx, { id: vaccinationId, branchId }, ctx.tenantId);
    if (data.vaccination.certificateNo) return data;

    const period = buddhistYearPeriod();
    const sequence = await nextDocumentNumber(tx, ctx.tenantId, branchId, "VC", period);
    const certificateNo = formatDocumentNumber("VC", data.branch.code, period, sequence);
    const vaccination = await tx.vaccination.update({ where: { id: vaccinationId }, data: { certificateNo } });
    await writeAuditLog(tx, ctx, {
      action: "vaccination.certificate_issued",
      entityType: "Vaccination",
      entityId: vaccination.id,
      after: { certificateNo },
    });
    return { ...data, vaccination: { ...data.vaccination, certificateNo } };
  });
}

type DueVaccination = {
  id: string;
  petId: string;
  petName: string;
  ownerName: string;
  phone: string | null;
  vaccineName: string;
  nextDueDate: string;
  daysLeft: number;
};

export async function listDueVaccinations(ctx: AppContext, { withinDays }: { withinDays: 7 | 30 }) {
  ctx.can("patient:read");
  const today = bangkokBusinessDate();
  const branches = branchReadFilter(ctx.actor).branchId?.in;
  if (branches?.length === 0) return [];
  const branchFilter = branches
    ? Prisma.sql`AND v.branch_id = ANY(ARRAY[${Prisma.join(branches)}]::uuid[])`
    : Prisma.empty;
  // เข็มล่าสุดที่อยู่นอกช่วงนัดหรือไม่มีวันนัดต้องตัดการติดตามเข็มเก่าด้วย
  return ctx.tx((tx) => tx.$queryRaw<DueVaccination[]>`
    SELECT v.id, p.id AS "petId", p.name AS "petName", concat_ws(' ', o.first_name, o.last_name) AS "ownerName",
           phone.digits AS phone, v.vaccine_name AS "vaccineName", v.next_due_at::text AS "nextDueDate",
           v.next_due_at - ${today}::date AS "daysLeft"
    FROM "Vaccination" v
    JOIN "Pet" p ON p.id = v.pet_id AND p.tenant_id = v.tenant_id AND p.status = 'ACTIVE' AND p.deleted_at IS NULL
    JOIN "Owner" o ON o.id = p.owner_id AND o.tenant_id = v.tenant_id AND o.deleted_at IS NULL
    LEFT JOIN LATERAL (
      SELECT digits FROM "OwnerPhone"
      WHERE owner_id = o.id AND tenant_id = v.tenant_id
      ORDER BY is_primary DESC, id LIMIT 1
    ) phone ON true
    WHERE v.tenant_id = ${ctx.tenantId}::uuid ${branchFilter}
      AND v.next_due_at BETWEEN ${today}::date - 90 AND ${today}::date + ${withinDays}::int
      AND NOT EXISTS (
        SELECT 1 FROM "Vaccination" newer
        WHERE newer.tenant_id = v.tenant_id AND newer.pet_id = v.pet_id
          AND lower(coalesce(nullif(btrim(newer.vaccine_type), ''), btrim(newer.vaccine_name)))
            = lower(coalesce(nullif(btrim(v.vaccine_type), ''), btrim(v.vaccine_name)))
          AND (newer.administered_at, newer.id) > (v.administered_at, v.id)
      )
    ORDER BY v.next_due_at, p.name, v.id`);
}

export async function hasValidVaccination(tx: Prisma.TransactionClient, petId: string, onDate: Date) {
  const date = new Date(`${bangkokBusinessDate(onDate)}T00:00:00Z`);
  return Boolean(await tx.vaccination.findFirst({
    where: { petId, nextDueAt: { gte: date } },
    select: { id: true },
  }));
}
