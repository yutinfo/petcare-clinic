import type { KennelSize, ServiceCategory } from "@prisma/client";
import { KENNEL_SIZE } from "@/components/staff/labels";
import { WEEKDAYS, type OpenStatus, type Weekday } from "@/lib/opening-hours";
import type {
  StorefrontKennelGroup,
  StorefrontProduct,
  StorefrontService,
} from "@/server/public-storefront";

export const SERVICE_CATEGORY_ORDER: readonly ServiceCategory[] = [
  "CONSULT",
  "VACCINE",
  "LAB",
  "IMAGING",
  "PROCEDURE",
  "SURGERY",
  "GROOMING",
  "BOARDING",
  "NURSING",
  "OTHER",
];

export const SERVICE_CATEGORY_LABEL: Record<ServiceCategory, string> = {
  CONSULT: "ตรวจรักษา",
  VACCINE: "วัคซีน",
  LAB: "ตรวจแล็บ",
  IMAGING: "เอกซเรย์และอัลตราซาวด์",
  PROCEDURE: "หัตถการ",
  SURGERY: "ผ่าตัด",
  GROOMING: "อาบน้ำตัดขน",
  BOARDING: "ฝากเลี้ยง",
  NURSING: "ดูแลผู้ป่วยใน",
  OTHER: "อื่น ๆ",
};

export const PRODUCT_TYPE_ORDER: readonly StorefrontProduct["type"][] = [
  "FOOD",
  "RETAIL",
  "SUPPLEMENT",
];

export const PRODUCT_TYPE_LABEL: Record<StorefrontProduct["type"], string> = {
  FOOD: "อาหาร",
  RETAIL: "ของใช้",
  SUPPLEMENT: "อาหารเสริม",
};

export const THAI_WEEKDAY: Record<Weekday, string> = {
  sun: "อาทิตย์",
  mon: "จันทร์",
  tue: "อังคาร",
  wed: "พุธ",
  thu: "พฤหัสบดี",
  fri: "ศุกร์",
  sat: "เสาร์",
};

export const DISPLAY_WEEKDAYS: readonly Weekday[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

const KENNEL_SIZE_ORDER: readonly KennelSize[] = [
  "SMALL",
  "MEDIUM",
  "LARGE",
  "CAT_CONDO",
];

export function formatBaht(satang: number): string {
  const baht = satang / 100;
  const hasSatang = satang % 100 !== 0;
  const formatted = baht.toLocaleString("th-TH", {
    minimumFractionDigits: hasSatang ? 2 : 0,
    maximumFractionDigits: hasSatang ? 2 : 0,
  });
  return `${formatted} บาท`;
}

export function phoneToHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function bangkokWeekday(now: Date): Weekday {
  const short = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
  })
    .format(now)
    .toLowerCase() as Weekday;
  return WEEKDAYS.includes(short) ? short : "mon";
}

export function formatOpenStatus(status: OpenStatus, today: Weekday): string {
  if (status.open) {
    return `เปิดอยู่ · ปิด ${status.closesAt}`;
  }
  const todayIdx = WEEKDAYS.indexOf(today);
  const nextIdx = WEEKDAYS.indexOf(status.nextOpen.day);
  let dayLabel: string;
  if (nextIdx === todayIdx) {
    dayLabel = "วันนี้";
  } else if (nextIdx === (todayIdx + 1) % 7) {
    dayLabel = "พรุ่งนี้";
  } else {
    dayLabel = `วัน${THAI_WEEKDAY[status.nextOpen.day]}`;
  }
  return `ปิดแล้ว · เปิดอีกครั้ง ${dayLabel} ${status.nextOpen.time}`;
}

// The hero names only what owners come in for; diagnostics get one trailing clause
// so the sentence stays short however many categories the catalog has.
const HEADLINE_CATEGORIES: readonly ServiceCategory[] = [
  "CONSULT",
  "VACCINE",
  "BOARDING",
  "GROOMING",
];
const DIAGNOSTIC_CATEGORIES = ["LAB", "IMAGING"] as const;
const DIAGNOSTIC_LABEL: Record<(typeof DIAGNOSTIC_CATEGORIES)[number], string> =
  {
    LAB: "ตรวจแล็บ",
    IMAGING: "ทำภาพวินิจฉัย",
  };

function joinThai(labels: readonly string[]): string {
  const last = labels.at(-1) ?? "";
  if (labels.length <= 1) return last;
  return `${labels.slice(0, -1).join(" ")} และ${last}`;
}

export function buildServicesSummary(
  services: readonly StorefrontService[],
): string | null {
  const present = new Set(services.map((s) => s.category));
  const headline = HEADLINE_CATEGORIES.filter((cat) => present.has(cat)).map(
    (cat) => SERVICE_CATEGORY_LABEL[cat],
  );
  const diagnostics = DIAGNOSTIC_CATEGORIES.filter((cat) =>
    present.has(cat),
  ).map((cat) => DIAGNOSTIC_LABEL[cat]);
  const diagClause =
    diagnostics.length > 0 ? `${joinThai(diagnostics)}ได้ในคลินิก` : null;
  if (headline.length === 0) return diagClause;
  const lead =
    headline.length > 1 ? `${joinThai(headline)} ในที่เดียว` : joinThai(headline);
  return diagClause ? `${lead} ${diagClause}` : lead;
}

export function groupServicesByCategory(
  services: readonly StorefrontService[],
): Array<{
  category: ServiceCategory;
  label: string;
  items: StorefrontService[];
}> {
  const buckets = new Map<ServiceCategory, StorefrontService[]>();
  for (const service of services) {
    const list = buckets.get(service.category) ?? [];
    list.push(service);
    buckets.set(service.category, list);
  }
  return SERVICE_CATEGORY_ORDER.filter((cat) => buckets.has(cat)).map(
    (cat) => ({
      category: cat,
      label: SERVICE_CATEGORY_LABEL[cat],
      items: buckets.get(cat)!,
    }),
  );
}

export function groupProductsByType(
  products: readonly StorefrontProduct[],
): Array<{
  type: StorefrontProduct["type"];
  label: string;
  items: StorefrontProduct[];
}> {
  const buckets = new Map<StorefrontProduct["type"], StorefrontProduct[]>();
  for (const product of products) {
    const list = buckets.get(product.type) ?? [];
    list.push(product);
    buckets.set(product.type, list);
  }
  return PRODUCT_TYPE_ORDER.filter((type) => buckets.has(type)).map((type) => ({
    type,
    label: PRODUCT_TYPE_LABEL[type],
    items: buckets.get(type)!,
  }));
}

export function formatKennelZones(
  kennels: readonly StorefrontKennelGroup[],
): Array<{ zone: string | null; summary: string }> {
  const byZone = new Map<string, StorefrontKennelGroup[]>();
  for (const k of kennels) {
    const key = k.zone?.trim() ?? "";
    const list = byZone.get(key) ?? [];
    list.push(k);
    byZone.set(key, list);
  }
  return [...byZone.entries()].map(([zoneKey, items]) => {
    const sorted = [...items].sort(
      (a, b) =>
        KENNEL_SIZE_ORDER.indexOf(a.size) - KENNEL_SIZE_ORDER.indexOf(b.size),
    );
    const summary = sorted
      .map(
        (item) =>
          `${KENNEL_SIZE[item.size] ?? item.size} ${item.count.toLocaleString("th-TH")}`,
      )
      .join(" · ");
    return {
      zone: zoneKey.length > 0 ? zoneKey : null,
      summary,
    };
  });
}
