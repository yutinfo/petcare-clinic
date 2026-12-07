import { headers } from "next/headers";
import { prisma } from "@/server/db/prisma";
import { tenantSlugFromHost } from "@/server/tenancy";
import { loadStorefront, type Storefront } from "./storefront-query";

export type * from "./storefront-query";

/** หน้าแรกสาธารณะ: คลินิกจาก subdomain — null เมื่อเปิดจากโดเมนกลางหรือคลินิกไม่เปิดให้บริการ */
export async function getPublicStorefront(): Promise<Storefront | null> {
  const slug = tenantSlugFromHost((await headers()).get("host"));
  if (!slug) return null;
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true, displayName: true, status: true },
  });
  if (!tenant || (tenant.status !== "ACTIVE" && tenant.status !== "TRIAL")) return null;
  return loadStorefront(prisma, tenant.id, tenant.displayName);
}
