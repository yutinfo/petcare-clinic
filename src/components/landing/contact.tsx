import Link from "next/link";
import type { Weekday } from "@/lib/opening-hours";
import type { StorefrontBranch } from "@/server/public-storefront";
import { DISPLAY_WEEKDAYS, THAI_WEEKDAY, phoneToHref } from "./format";

type ContactSectionProps = {
  branches: readonly StorefrontBranch[];
  today: Weekday;
};

export function ContactSection({ branches, today }: ContactSectionProps) {
  if (branches.length === 0) return null;

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="scroll-mt-20 bg-teal-deep text-white"
    >
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
        <h2
          id="contact-heading"
          className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight sm:text-3xl"
        >
          ติดต่อคลินิก
        </h2>

        <div className="mt-8 space-y-10 divide-y divide-white/15">
          {branches.map((branch) => (
            <div
              key={branch.code}
              className="grid gap-8 pt-8 first:pt-0 lg:grid-cols-12 lg:gap-12"
            >
              <div className="min-w-0 lg:col-span-6">
                <h3 className="font-[family-name:var(--font-display)] text-xl font-bold">
                  {branch.name}
                </h3>

                {branch.address ? (
                  <p className="mt-3 text-base leading-relaxed text-white/90">{branch.address}</p>
                ) : null}

                {branch.phone ? (
                  <div className="mt-4">
                    <a
                      href={phoneToHref(branch.phone)}
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-white/30 px-4 text-base font-semibold text-white tabular-nums transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-deep"
                    >
                      โทร {branch.phone}
                    </a>
                  </div>
                ) : null}
              </div>

              {branch.hours ? (
                <div className="lg:col-span-6">
                  <h4 className="text-sm font-semibold tracking-wide text-white/80">เวลาเปิดทำการ</h4>
                  <dl className="mt-3 divide-y divide-white/15 border-y border-white/15 text-sm sm:text-base">
                    {DISPLAY_WEEKDAYS.map((day) => {
                      const slot = branch.hours?.[day] ?? null;
                      const isToday = day === today;
                      return (
                        <div
                          key={day}
                          className={`flex items-center justify-between gap-4 px-2.5 py-2 ${
                            isToday ? "bg-white/15 font-semibold" : ""
                          }`}
                        >
                          <dt className="flex items-center gap-2">
                            <span>{THAI_WEEKDAY[day]}</span>
                            {isToday ? (
                              <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[13px] font-medium">
                                วันนี้
                              </span>
                            ) : null}
                          </dt>
                          <dd className="whitespace-nowrap tabular-nums">
                            {slot ? `${slot.open} – ${slot.close}` : "ปิด"}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-white/15 pt-8">
          <Link
            href="/portal/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-coral px-5 text-base font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-deep"
          >
            จองคิวออนไลน์
          </Link>
          <p className="mt-3 text-sm text-white/85">
            ครั้งแรกให้แจ้งเคาน์เตอร์ผูกเบอร์โทรก่อน แล้วขอรหัสเข้าพอร์ทัลได้
          </p>
        </div>
      </div>
    </section>
  );
}
