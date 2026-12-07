import Image from "next/image";
import type { StorefrontProduct } from "@/server/public-storefront";
import { formatBaht, groupProductsByType } from "./format";

type ShopSectionProps = {
  products: readonly StorefrontProduct[];
};

export function ShopSection({ products }: ShopSectionProps) {
  if (products.length === 0) return null;

  const groups = groupProductsByType(products);

  return (
    <section
      id="shop"
      aria-labelledby="shop-heading"
      className="mx-auto max-w-6xl scroll-mt-20 border-t border-stone-900/12 px-5 py-12 sm:px-8 sm:py-16"
    >
      <h2
        id="shop-heading"
        className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-teal-deep sm:text-3xl"
      >
        สินค้าที่คลินิก
      </h2>

      <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-frame lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
          <Image
            src="/landing/shop.webp"
            width={1200}
            height={900}
            alt="ภาพประกอบมุมสินค้าอาหาร ของใช้ และอาหารเสริมสำหรับสัตว์เลี้ยงที่คลินิก"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="space-y-8 lg:col-span-7">
          {groups.map((group) => (
            <div key={group.type}>
              <h3 className="mb-3 font-[family-name:var(--font-display)] text-lg font-bold text-teal-deep">
                {group.label}
              </h3>

              <div className="border-t border-stone-900/12">
                {group.items.map((product) => (
                  <div
                    key={product.code}
                    className="flex items-baseline justify-between gap-4 border-b border-stone-900/12 py-3 text-base"
                  >
                    <span className="min-w-0 text-ink break-words">
                      {product.name}
                    </span>
                    <span className="shrink-0 font-semibold whitespace-nowrap text-ink tabular-nums">
                      {formatBaht(product.priceSatang)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-6 text-sm text-stone-600">
        สอบถามสต็อกที่เคาน์เตอร์ ยาที่ต้องใช้ใบสั่งสัตวแพทย์จ่ายหลังตรวจเท่านั้น
      </p>
    </section>
  );
}
