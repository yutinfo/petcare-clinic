import Image from "next/image";
import Link from "next/link";
import type { StorefrontKennelGroup, StorefrontService } from "@/server/public-storefront";
import { formatBaht, formatKennelZones } from "./format";

type BoardingSectionProps = {
  services: readonly StorefrontService[];
  kennels: readonly StorefrontKennelGroup[];
};

export function BoardingSection({ services, kennels }: BoardingSectionProps) {
  if (services.length === 0 && kennels.length === 0) return null;

  const primaryRate = services[0] ?? null;
  const extraServices = services.slice(1);
  const zones = formatKennelZones(kennels);

  return (
    <section
      id="boarding"
      aria-labelledby="boarding-heading"
      className="mx-auto max-w-6xl scroll-mt-20 border-t border-stone-900/12 px-5 py-12 sm:px-8 sm:py-16"
    >
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-frame">
            <Image
              src="/landing/boarding.webp"
              width={1200}
              height={900}
              alt="ภาพประกอบพื้นที่ฝากเลี้ยงสัตว์เลี้ยงของคลินิก"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <h2
            id="boarding-heading"
            className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-teal-deep sm:text-3xl"
          >
            ฝากเลี้ยง
          </h2>

          {primaryRate ? (
            <p className="mt-4 flex flex-wrap items-baseline gap-2">
              <span className="font-[family-name:var(--font-display)] text-3xl font-bold text-ink tabular-nums">
                {formatBaht(primaryRate.priceSatang)}
              </span>
              <span className="text-base text-stone-600">/ คืน</span>
              <span className="text-sm text-stone-600">({primaryRate.name})</span>
            </p>
          ) : null}

          {extraServices.length > 0 ? (
            <ul className="mt-4 space-y-2 border-t border-stone-900/12 pt-4">
              {extraServices.map((service) => (
                <li key={service.code} className="flex items-baseline gap-1 text-base">
                  <span className="min-w-0 text-ink break-words">{service.name}</span>
                  <span
                    aria-hidden
                    className="mx-2 min-w-4 flex-1 translate-y-[-4px] border-b border-dotted border-stone-400"
                  />
                  <span className="shrink-0 font-semibold whitespace-nowrap text-ink tabular-nums">
                    {formatBaht(service.priceSatang)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {zones.length > 0 ? (
            <div className="mt-6 border-t border-stone-900/12 pt-5">
              <h3 className="text-sm font-semibold text-teal-deep">ห้องพักที่มีให้บริการ</h3>
              <ul className="mt-2.5 space-y-1.5 text-base text-ink tabular-nums">
                {zones.map((item, idx) => (
                  <li key={item.zone ?? `zone-${idx}`}>
                    {item.zone ? `${item.zone} — ${item.summary}` : item.summary}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <ul className="mt-6 space-y-2 border-t border-stone-900/12 pt-5 text-sm leading-relaxed text-stone-600">
            <li>• วันเข้าพักต้องมีประวัติวัคซีนที่ยังไม่หมดอายุ</li>
            <li>• ดูสถานะสัตว์ที่ฝากไว้ได้ในพอร์ทัลลูกค้า</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

type GroomingSectionProps = {
  services: readonly StorefrontService[];
};

export function GroomingSection({ services }: GroomingSectionProps) {
  if (services.length === 0) return null;

  const hasBookable = services.some((s) => s.bookableOnline);

  return (
    <section
      id="grooming"
      aria-labelledby="grooming-heading"
      className="mx-auto max-w-6xl scroll-mt-20 border-t border-stone-900/12 px-5 py-12 sm:px-8 sm:py-16"
    >
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="min-w-0 lg:col-span-6">
          <h2
            id="grooming-heading"
            className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-teal-deep sm:text-3xl"
          >
            อาบน้ำตัดขน
          </h2>

          <ul className="mt-6 space-y-3.5">
            {services.map((service) => (
              <li key={service.code}>
                <div className="flex items-baseline gap-1 text-base">
                  <span className="min-w-0 font-medium text-ink break-words">{service.name}</span>
                  <span
                    aria-hidden
                    className="mx-2 min-w-4 flex-1 translate-y-[-4px] border-b border-dotted border-stone-400"
                  />
                  <span className="shrink-0 font-semibold whitespace-nowrap text-ink tabular-nums">
                    {formatBaht(service.priceSatang)}
                  </span>
                </div>
                {service.durationMinutes ? (
                  <p className="mt-1 text-[13px] text-stone-600 tabular-nums">
                    ประมาณ {service.durationMinutes.toLocaleString("th-TH")} นาที
                  </p>
                ) : null}
              </li>
            ))}
          </ul>

          {hasBookable ? (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center rounded-md bg-teal-deep/10 px-2.5 py-1 text-[13px] font-medium text-teal-deep">
                จองคิวออนไลน์ได้
              </span>
              <Link
                href="/portal/login"
                className="inline-flex min-h-[44px] items-center rounded-md text-sm font-semibold text-teal-deep underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
              >
                ไปหน้าจองคิว →
              </Link>
            </div>
          ) : null}
        </div>

        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-frame">
            <Image
              src="/landing/grooming.webp"
              width={1200}
              height={900}
              alt="ภาพประกอบบริการอาบน้ำและตัดขนสัตว์เลี้ยง"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

type VaccineSectionProps = {
  services: readonly StorefrontService[];
};

export function VaccineSection({ services }: VaccineSectionProps) {
  if (services.length === 0) return null;

  return (
    <section
      id="vaccine"
      aria-labelledby="vaccine-heading"
      className="mx-auto max-w-6xl scroll-mt-20 border-t border-stone-900/12 px-5 py-12 sm:px-8 sm:py-16"
    >
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-frame">
            <Image
              src="/landing/vaccine.webp"
              width={1200}
              height={900}
              alt="ภาพประกอบสมุดวัคซีนและบริการฉีดวัคซีนสัตว์เลี้ยง"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <h2
            id="vaccine-heading"
            className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-teal-deep sm:text-3xl"
          >
            วัคซีน
          </h2>

          <ul className="mt-6 space-y-3.5">
            {services.map((service) => (
              <li key={service.code} className="flex items-baseline gap-1 text-base">
                <span className="min-w-0 font-medium text-ink break-words">{service.name}</span>
                <span
                  aria-hidden
                  className="mx-2 min-w-4 flex-1 translate-y-[-4px] border-b border-dotted border-stone-400"
                />
                <span className="shrink-0 font-semibold whitespace-nowrap text-ink tabular-nums">
                  {formatBaht(service.priceSatang)}
                </span>
              </li>
            ))}
          </ul>

          <ul className="mt-6 space-y-2 border-t border-stone-900/12 pt-5 text-sm leading-relaxed text-stone-600">
            <li>• ออกใบรับรองการฉีดวัคซีนภาษาไทยคู่อังกฤษ</li>
            <li>• คลินิกบันทึกวันครบกำหนดเข็มถัดไปไว้ให้</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
