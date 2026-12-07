import Link from "next/link";
import { toBuddhistYear } from "@/modules/shared";

type SiteFooterProps = {
  clinicName: string;
  now: Date;
};

export function SiteFooter({ clinicName, now }: SiteFooterProps) {
  return (
    <footer className="border-t border-stone-900/12 bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-6 text-sm text-stone-600 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-8">
        <p className="tabular-nums">
          © {toBuddhistYear(now)} {clinicName}
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center rounded-md hover:text-teal-deep hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
          >
            สำหรับเจ้าหน้าที่
          </Link>
          <Link
            href="/portal/login"
            className="inline-flex min-h-[44px] items-center rounded-md hover:text-teal-deep hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
          >
            พอร์ทัลลูกค้า
          </Link>
          <span>ขับเคลื่อนด้วย PetCare Cloud</span>
        </div>
      </div>
    </footer>
  );
}
