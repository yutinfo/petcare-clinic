import { Bai_Jamjuree } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClinicMark } from "@/components/brand/logo";
import { ContactSection } from "@/components/landing/contact";
import { FirstVisitSection } from "@/components/landing/first-visit";
import { bangkokWeekday } from "@/components/landing/format";
import { Hero } from "@/components/landing/hero";
import { PriceBoard } from "@/components/landing/price-board";
import {
  BoardingSection,
  GroomingSection,
  VaccineSection,
} from "@/components/landing/service-sections";
import { ShopSection } from "@/components/landing/shop-section";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader, type NavAnchor } from "@/components/landing/site-header";
import { toBuddhistYear } from "@/modules/shared";
import { auth } from "@/server/auth/config";
import { getPublicStorefront } from "@/server/public-storefront";

const displayFont = Bai_Jamjuree({
  subsets: ["thai", "latin"],
  weight: ["600", "700"],
  variable: "--font-display",
});

function DefaultEntrance({ now }: { now: Date }) {
  return (
    <div className={`${displayFont.variable} min-h-screen bg-paper text-ink`}>
      <main className="mx-auto flex min-h-screen max-w-4xl flex-col px-5 py-10 sm:px-8">
        <header>
          <ClinicMark />
        </header>

        <section aria-labelledby="platform-heading" className="mt-14">
          <h1
            id="platform-heading"
            className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-teal-deep sm:text-4xl"
          >
            PetCare Cloud
          </h1>
          <p className="mt-3 max-w-xl text-base text-stone-600">
            เลือกทางเข้าให้ตรงกับบทบาทของคุณ — พนักงานคลินิก หรือเจ้าของสัตว์เลี้ยง
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Link
              href="/login"
              className="flex min-h-[44px] flex-col justify-between rounded-md border border-stone-900/12 bg-white p-6 transition-colors hover:border-teal-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
            >
              <div>
                <p className="text-[13px] font-medium text-teal-deep">สำหรับพนักงานคลินิก</p>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-xl font-bold text-ink">
                  เข้าสู่ระบบคลินิก
                </h2>
              </div>
              <span className="mt-5 text-sm font-semibold text-teal-deep">
                เข้าสู่ระบบด้วยอีเมล →
              </span>
            </Link>

            <Link
              href="/portal/login"
              className="flex min-h-[44px] flex-col justify-between rounded-md border border-stone-900/12 bg-white p-6 transition-colors hover:border-teal-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-deep focus-visible:ring-offset-2"
            >
              <div>
                <p className="text-[13px] font-medium text-teal-deep">สำหรับเจ้าของสัตว์เลี้ยง</p>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-xl font-bold text-ink">
                  พอร์ทัลลูกค้า
                </h2>
              </div>
              <span className="mt-5 text-sm font-semibold text-teal-deep">
                เข้าสู่ระบบด้วยเบอร์โทร →
              </span>
            </Link>
          </div>
        </section>

        <footer className="mt-auto pt-12 text-sm text-stone-600 tabular-nums">
          © {toBuddhistYear(now)} PetCare Cloud
        </footer>
      </main>
    </div>
  );
}

export default async function HomePage() {
  const session = await auth();
  if (session?.user.kind === "staff" && session.user.defaultBranchCode) {
    redirect(`/${session.user.defaultBranchCode}`);
  }
  if (session?.user.kind === "owner") {
    redirect("/portal");
  }

  const now = new Date();
  const storefront = await getPublicStorefront();
  if (!storefront) {
    return <DefaultEntrance now={now} />;
  }

  const today = bangkokWeekday(now);
  const boardingServices = storefront.services.filter((s) => s.category === "BOARDING");
  const groomingServices = storefront.services.filter((s) => s.category === "GROOMING");
  const vaccineServices = storefront.services.filter((s) => s.category === "VACCINE");

  const hasBoarding = boardingServices.length > 0 || storefront.kennels.length > 0;

  const anchors: NavAnchor[] = [];
  if (storefront.services.length > 0) {
    anchors.push({ href: "#prices", label: "บริการและราคา" });
  }
  if (hasBoarding) {
    anchors.push({ href: "#boarding", label: "ฝากเลี้ยง" });
  }
  if (groomingServices.length > 0) {
    anchors.push({ href: "#grooming", label: "อาบน้ำตัดขน" });
  }
  if (storefront.products.length > 0) {
    anchors.push({ href: "#shop", label: "ร้านค้า" });
  }
  if (storefront.branches.length > 0) {
    anchors.push({ href: "#contact", label: "ติดต่อ" });
  }

  return (
    <div className={`${displayFont.variable} min-h-screen bg-paper text-ink`}>
      <SiteHeader clinicName={storefront.clinicName} anchors={anchors} />

      <main>
        <Hero storefront={storefront} now={now} today={today} />
        <PriceBoard services={storefront.services} />
        <BoardingSection services={boardingServices} kennels={storefront.kennels} />
        <GroomingSection services={groomingServices} />
        <VaccineSection services={vaccineServices} />
        <ShopSection products={storefront.products} />
        <FirstVisitSection />
        <ContactSection branches={storefront.branches} today={today} />
      </main>

      <SiteFooter clinicName={storefront.clinicName} now={now} />
    </div>
  );
}
