import Link from "next/link";
import { ClinicMark } from "@/components/brand/logo";

export type NavAnchor = {
  href: string;
  label: string;
};

type SiteHeaderProps = {
  clinicName: string;
  anchors: readonly NavAnchor[];
};

export function SiteHeader({ clinicName, anchors }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-900/12 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-4 px-5 py-2 sm:min-h-16 sm:px-8">
        <a
          href="#top"
          className="inline-flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
        >
          <ClinicMark iconOnly />
          <span className="truncate font-[family-name:var(--font-display)] text-base font-bold text-ink sm:text-lg">
            {clinicName}
          </span>
        </a>

        {anchors.length > 0 ? (
          <nav aria-label="เมนูหลัก" className="hidden items-center gap-1 md:flex">
            {anchors.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-stone-600 transition-colors hover:text-teal-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
              >
                {item.label}
              </a>
            ))}
          </nav>
        ) : null}

        <Link
          href="/portal/login"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg bg-coral px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
        >
          จองคิวออนไลน์
        </Link>
      </div>
    </header>
  );
}
