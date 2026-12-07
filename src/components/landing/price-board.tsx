import type { StorefrontService } from "@/server/public-storefront";
import { formatBaht, groupServicesByCategory } from "./format";

type PriceBoardProps = {
  services: readonly StorefrontService[];
};

export function PriceBoard({ services }: PriceBoardProps) {
  if (services.length === 0) return null;

  const groups = groupServicesByCategory(services);

  return (
    <section
      id="prices"
      aria-labelledby="prices-heading"
      className="mx-auto max-w-6xl scroll-mt-20 px-5 py-12 sm:px-8 sm:py-16"
    >
      <div className="mb-6">
        <h2
          id="prices-heading"
          className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-teal-deep sm:text-3xl"
        >
          ราคาบริการ
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          ราคาจากระบบของคลินิก ณ วันนี้ ค่ายาและหัตถการเพิ่มเติมสัตวแพทย์จะแจ้งก่อนทุกครั้ง
        </p>
      </div>

      <div className="border-[1.5px] border-ink bg-white p-6 sm:p-10">
        <div className="columns-1 gap-12 md:columns-2">
          {groups.map((group) => (
            <div key={group.category} className="mb-8 break-inside-avoid last:mb-0">
              <h3 className="mb-4 border-b border-stone-900/12 pb-2 font-[family-name:var(--font-display)] text-lg font-bold text-teal-deep">
                {group.label}
              </h3>

              <ul className="space-y-3.5">
                {group.items.map((service) => (
                  <li key={service.code}>
                    <div className="flex items-baseline gap-1">
                      <span className="min-w-0 font-medium text-ink break-words">
                        {service.name}
                      </span>
                      <span
                        aria-hidden
                        className="mx-2 min-w-4 flex-1 translate-y-[-4px] border-b border-dotted border-stone-400"
                      />
                      <span className="shrink-0 font-semibold whitespace-nowrap text-ink tabular-nums">
                        {formatBaht(service.priceSatang)}
                      </span>
                    </div>

                    {service.durationMinutes || service.bookableOnline ? (
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-stone-600">
                        {service.durationMinutes ? (
                          <span className="tabular-nums">
                            ประมาณ {service.durationMinutes.toLocaleString("th-TH")} นาที
                          </span>
                        ) : null}
                        {service.bookableOnline ? (
                          <span className="inline-flex items-center rounded-md bg-teal-deep/10 px-2 py-0.5 text-[13px] font-medium text-teal-deep">
                            จองออนไลน์ได้
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
