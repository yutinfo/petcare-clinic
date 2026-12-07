import type { KennelSize, Prisma, PrismaClient, ServiceCategory } from "@prisma/client";
import { parseWeeklyHours, type WeeklyHours } from "@/lib/opening-hours";
import { withTenant } from "@/server/db/tenant-client";

/** สินค้าที่แสดงหน้าเว็บได้ — ยา วัคซีน เวชภัณฑ์ ไม่โฆษณาต่อสาธารณะ */
const PUBLIC_PRODUCT_TYPES = ["FOOD", "RETAIL", "SUPPLEMENT"] as const;

export type StorefrontBranch = {
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  hours: WeeklyHours | null;
};

export type StorefrontService = {
  code: string;
  name: string;
  category: ServiceCategory;
  description: string | null;
  priceSatang: number;
  durationMinutes: number | null;
  bookableOnline: boolean;
};

export type StorefrontProduct = {
  code: string;
  name: string;
  type: (typeof PUBLIC_PRODUCT_TYPES)[number];
  category: string | null;
  priceSatang: number;
};

export type StorefrontKennelGroup = { zone: string | null; size: KennelSize; count: number };

export type Storefront = {
  clinicName: string;
  branches: StorefrontBranch[];
  services: StorefrontService[];
  products: StorefrontProduct[];
  kennels: StorefrontKennelGroup[];
};

function joinAddress(b: {
  addressLine: string | null;
  subDistrict: string | null;
  district: string | null;
  province: string | null;
  postalCode: string | null;
}): string | null {
  const parts = [b.addressLine, b.subDistrict, b.district, b.province, b.postalCode].filter(
    (p): p is string => Boolean(p?.trim()),
  );
  return parts.length > 0 ? parts.join(" ") : null;
}

/** อ่านแค็ตตาล็อกของคลินิกเดียวผ่าน RLS — `db` ต้องเป็น client ของ role แอป ไม่ใช่ migrator */
export async function loadStorefront(db: PrismaClient, tenantId: string, clinicName: string): Promise<Storefront> {
  return withTenant(db, tenantId, async (tx: Prisma.TransactionClient) => {
    const [branches, services, products, kennels] = await Promise.all([
      tx.branch.findMany({
        where: { isActive: true },
        orderBy: [{ isHeadOffice: "desc" }, { code: "asc" }],
        select: {
          code: true,
          name: true,
          addressLine: true,
          subDistrict: true,
          district: true,
          province: true,
          postalCode: true,
          phone: true,
          openTimeJson: true,
        },
      }),
      tx.serviceItem.findMany({
        where: { isActive: true },
        orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
        select: {
          code: true,
          name: true,
          category: true,
          description: true,
          priceSatang: true,
          durationMinutes: true,
          isBookableOnline: true,
        },
      }),
      tx.product.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          type: { in: [...PUBLIC_PRODUCT_TYPES] },
          isControlled: false,
          requiresPrescription: false,
        },
        orderBy: [{ type: "asc" }, { name: "asc" }],
        select: { code: true, name: true, type: true, category: true, defaultPriceSatang: true },
      }),
      tx.kennelProfile.findMany({
        where: { resource: { isActive: true } },
        select: { zone: true, size: true },
      }),
    ]);

    const kennelGroups = new Map<string, StorefrontKennelGroup>();
    for (const k of kennels) {
      const key = `${k.zone ?? ""}|${k.size}`;
      const group = kennelGroups.get(key) ?? { zone: k.zone, size: k.size, count: 0 };
      group.count += 1;
      kennelGroups.set(key, group);
    }

    return {
      clinicName,
      branches: branches.map((b) => ({
        code: b.code,
        name: b.name,
        address: joinAddress(b),
        phone: b.phone?.trim() || null,
        hours: parseWeeklyHours(b.openTimeJson),
      })),
      services: services.map((s) => ({
        code: s.code,
        name: s.name,
        category: s.category,
        description: s.description,
        priceSatang: s.priceSatang,
        durationMinutes: s.durationMinutes,
        bookableOnline: s.isBookableOnline,
      })),
      products: products.map((p) => ({
        code: p.code,
        name: p.name,
        type: p.type as StorefrontProduct["type"],
        category: p.category,
        priceSatang: p.defaultPriceSatang,
      })),
      kennels: [...kennelGroups.values()],
    };
  });
}
