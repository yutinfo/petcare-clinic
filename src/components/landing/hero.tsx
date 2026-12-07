import Image from "next/image";
import Link from "next/link";
import { openStatusAt, type Weekday } from "@/lib/opening-hours";
import type { Storefront } from "@/server/public-storefront";
import {
  buildServicesSummary,
  formatBaht,
  formatOpenStatus,
  phoneToHref,
} from "./format";

type HeroProps = {
  storefront: Storefront;
  now: Date;
  today: Weekday;
};

export function Hero({ storefront, now, today }: HeroProps) {
  const primaryBranch = storefront.branches[0] ?? null;
  const openStatus = primaryBranch?.hours ? openStatusAt(primaryBranch.hours, now) : null;
  const summary = buildServicesSummary(storefront.services);

  const consultPrices = storefront.services
    .filter((s) => s.category === "CONSULT")
    .map((s) => s.priceSatang);
  const minConsultPrice = consultPrices.length > 0 ? Math.min(...consultPrices) : null;
  const totalKennels = storefront.kennels.reduce((sum, k) => sum + k.count, 0);
  const bookableCount = storefront.services.filter((s) => s.bookableOnline).length;

  const facts: Array<{ label: string; value: string }> = [];
  if (minConsultPrice !== null) {
    facts.push({ label: "ค่าตรวจเริ่มต้น", value: formatBaht(minConsultPrice) });
  }
  if (totalKennels > 0) {
    facts.push({
      label: "ห้องฝากเลี้ยง",
      value: `${totalKennels.toLocaleString("th-TH")} ห้อง`,
    });
  }
  if (bookableCount > 0) {
    facts.push({
      label: "จองออนไลน์ได้",
      value: `${bookableCount.toLocaleString("th-TH")} บริการ`,
    });
  }

  return (
    <section
      id="top"
      aria-labelledby="clinic-heading"
      className="mx-auto max-w-6xl px-5 pt-10 pb-12 sm:px-8 sm:pt-14 sm:pb-16"
    >
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="min-w-0 lg:col-span-6">
          {primaryBranch ? (
            <p className="text-sm font-semibold tracking-wide text-teal-deep">
              {primaryBranch.name}
            </p>
          ) : null}

          <h1
            id="clinic-heading"
            className="mt-2 font-[family-name:var(--font-display)] text-[clamp(2rem,1.4rem+2.6vw,3.5rem)] leading-[1.12] font-bold tracking-tight text-ink"
          >
            {storefront.clinicName}
          </h1>

          {summary ? (
            <p className="mt-4 max-w-xl text-base leading-relaxed text-stone-600">{summary}</p>
          ) : null}

          {openStatus ? (
            <div className="mt-5 inline-flex items-center gap-2 rounded-md border border-stone-900/12 bg-white px-3 py-1.5 text-sm font-medium text-ink">
              <span
                aria-hidden
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  openStatus.open ? "bg-emerald-600" : "bg-stone-500"
                }`}
              />
              <span className="tabular-nums">{formatOpenStatus(openStatus, today)}</span>
            </div>
          ) : null}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/portal/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-coral px-5 text-base font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
            >
              จองคิวออนไลน์
            </Link>

            {primaryBranch?.phone ? (
              <a
                href={phoneToHref(primaryBranch.phone)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-stone-900/20 bg-white px-5 text-base font-medium text-ink tabular-nums transition-colors hover:border-teal-deep hover:text-teal-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
              >
                โทร {primaryBranch.phone}
              </a>
            ) : null}
          </div>

          {storefront.services.length > 0 ? (
            <div className="mt-4">
              <a
                href="#prices"
                className="inline-flex min-h-[44px] items-center rounded-md text-sm font-semibold text-teal-deep underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
              >
                ดูราคาบริการ ↓
              </a>
            </div>
          ) : null}
        </div>

        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-frame">
            <Image
              src="/landing/hero.webp"
              width={1600}
              height={1200}
              alt={`ภาพประกอบคลินิกสัตวแพทย์ ${storefront.clinicName}`}
              priority
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>

      {facts.length > 0 ? (
        <dl
          className={`mt-10 grid divide-y divide-stone-900/12 border-y border-stone-900/12 sm:mt-14 sm:divide-x sm:divide-y-0 ${
            facts.length === 3
              ? "sm:grid-cols-3"
              : facts.length === 2
                ? "sm:grid-cols-2"
                : "sm:grid-cols-1"
          }`}
        >
          {facts.map((fact) => (
            <div key={fact.label} className="py-4 sm:px-6 sm:first:pl-0 sm:last:pr-0">
              <dt className="text-sm text-stone-600">{fact.label}</dt>
              <dd className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold text-teal-deep tabular-nums sm:text-2xl">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
