"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LocaleSwitch } from "./locale-switch";
import {
  Banknote,
  CalendarDays,
  ClipboardList,
  LayoutGrid,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  PawPrint,
  Pill,
  Scissors,
  Search,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { ClinicMark } from "@/components/brand/logo";
import { ConfirmProvider } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, STAFF_NAV, TONE_CLASS } from "./nav";

const ICONS = {
  home: PawPrint,
  reception: Stethoscope,
  queue: LayoutGrid,
  appointments: CalendarDays,
  clients: Users,
  vaccines: Syringe,
  pharmacy: Pill,
  inventory: Package,
  pos: Banknote,
  billing: ClipboardList,
  boarding: Warehouse,
  grooming: Scissors,
} as const;

const DOCK = ["reception", "queue", "pos", "pharmacy"] as const;

// สถานะย่อเมนูเก็บใน localStorage อ่านผ่าน useSyncExternalStore ให้ server render เป็นแบบขยายเสมอ
const COLLAPSE_KEY = "petcare.navCollapsed";
const collapseListeners = new Set<() => void>();
function subscribeCollapse(fn: () => void) {
  collapseListeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    collapseListeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}
function readCollapse() {
  return window.localStorage.getItem(COLLAPSE_KEY) === "1";
}
function writeCollapse(value: boolean) {
  window.localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  collapseListeners.forEach((fn) => fn());
}

export function StaffShell({
  branch,
  tenantName,
  branchName,
  displayName,
  signOut,
  children,
}: {
  branch: string;
  tenantName: string;
  branchName: string;
  displayName: string;
  signOut: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("common");
  const nav = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [clock, setClock] = useState("");
  const [query, setQuery] = useState("");
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapse, () => false);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString(locale === "en" ? "en-GB" : "th-TH", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Bangkok",
        }),
      );
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [locale]);

  function hrefOf(itemHref: string) {
    return `/${branch}${itemHref ? `/${itemHref}` : ""}`;
  }

  function isActive(itemHref: string) {
    const path = hrefOf(itemHref);
    if (!itemHref) return pathname === path || pathname === `${path}/`;
    return pathname === path || pathname.startsWith(`${path}/`);
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/${branch}/clients?q=${encodeURIComponent(q)}` : `/${branch}/clients`);
  }

  function renderNav(compact: boolean) {
    const home = STAFF_NAV.filter((item) => item.group === "");
    return (
      <>
        {home.map((item) => (
          <NavLink
            key={item.href}
            href={hrefOf(item.href)}
            label={nav(`${item.key}.label`)}
            hint={nav(`${item.key}.hint`)}
            tone={item.tone}
            icon={item.icon}
            active={isActive(item.href)}
            compact={compact}
          />
        ))}
        {NAV_GROUPS.map((group) => (
          <div key={group} className="mt-3">
            {compact ? (
              <div className="mx-3 mb-1 border-t border-stone-100" />
            ) : (
              <p className="mb-0.5 px-2.5 text-[11px] font-medium tracking-wide text-stone-400">
                {nav(`groups.${group}`)}
              </p>
            )}
            {STAFF_NAV.filter((item) => item.group === group).map((item) => (
              <NavLink
                key={item.href}
                href={hrefOf(item.href)}
                label={nav(`${item.key}.label`)}
                hint={nav(`${item.key}.hint`)}
                tone={item.tone}
                icon={item.icon}
                active={isActive(item.href)}
                compact={compact}
              />
            ))}
          </div>
        ))}
      </>
    );
  }

  return (
    <ConfirmProvider>
      <div className={cn("min-h-screen", collapsed ? "lg:pl-16" : "lg:pl-56")}>
        <aside
          className={cn(
            "no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-stone-200/70 bg-white lg:flex",
            collapsed ? "w-16" : "w-56",
          )}
        >
          <Link
            href={`/${branch}`}
            className={cn("flex h-12 shrink-0 items-center border-b border-stone-100", collapsed ? "justify-center" : "px-3")}
          >
            <ClinicMark iconOnly={collapsed} />
          </Link>
          <nav className="flex-1 overflow-y-auto px-2 py-2">{renderNav(collapsed)}</nav>
          <div className="shrink-0 border-t border-stone-100 p-2">
            {collapsed ? (
              <Link
                href={`/${branch}/account/security`}
                title={t("accountSecurity")}
                aria-label={t("accountSecurity")}
                className={cn(
                  "mb-1 flex h-8 w-full items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-ink",
                  pathname === `/${branch}/account/security` && "bg-teal-50 text-teal-deep",
                )}
              >
                <ShieldCheck className="h-4 w-4" />
              </Link>
            ) : (
              <div className="mb-1 px-2 py-1">
                <p className="truncate text-sm font-medium text-ink">{displayName}</p>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-stone-500">{branchName}</p>
                  {signOut}
                </div>
                <Link
                  href={`/${branch}/account/security`}
                  className={cn(
                    "mt-1 inline-flex items-center gap-1.5 text-xs underline-offset-2 hover:underline",
                    pathname === `/${branch}/account/security`
                      ? "font-medium text-teal-deep"
                      : "text-stone-500 hover:text-ink",
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t("accountSecurity")}
                </Link>
              </div>
            )}
            <button
              type="button"
              onClick={() => writeCollapse(!collapsed)}
              className="flex h-8 w-full items-center justify-center gap-2 rounded-lg text-xs text-stone-500 hover:bg-stone-100 hover:text-ink"
              aria-label={collapsed ? t("expandMenu") : t("collapseMenu")}
              title={collapsed ? t("expandMenu") : t("collapseMenu")}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              {collapsed ? null : t("collapseMenu")}
            </button>
          </div>
        </aside>

        <header className="no-print sticky top-0 z-20 border-b border-stone-200/70 bg-white/90 backdrop-blur-md">
          <div className="flex h-12 items-center gap-3 px-3 lg:px-5">
            <Link href={`/${branch}`} className="shrink-0 lg:hidden">
              <ClinicMark iconOnly />
            </Link>
            <form onSubmit={submitSearch} className="relative min-w-0 flex-1 sm:max-w-md" role="search">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchLabel")}
                className="h-8 w-full rounded-lg border border-stone-200 bg-stone-50 pl-8 pr-3 text-base outline-none placeholder:text-stone-400 focus:border-teal focus:bg-white focus:ring-2 focus:ring-mint/30 lg:text-sm"
              />
            </form>
            <p className="ml-auto hidden truncate text-sm text-stone-500 xl:block">
              {tenantName} · {branchName}
            </p>
            <span className="hidden text-sm tabular-nums text-stone-500 sm:inline">{clock}</span>
            <LocaleSwitch />
          </div>
        </header>

        <main className="px-3 py-4 pb-24 lg:px-5 lg:pb-6">{children}</main>

        <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/80 bg-white/95 px-2 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md lg:hidden">
          <ul className="grid grid-cols-5 gap-1">
            {DOCK.map((key) => {
              const item = STAFF_NAV.find((n) => n.href === key);
              if (!item) return null;
              const Icon = ICONS[item.icon];
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={hrefOf(item.href)}
                    className={cn(
                      "flex min-h-12 flex-col items-center justify-center rounded-xl text-[11px] font-medium",
                      active ? "bg-teal-50 text-teal" : "text-stone-500",
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                    {nav(`${item.key}.label`)}
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex min-h-12 w-full flex-col items-center justify-center rounded-xl text-[11px] font-medium text-stone-500"
              >
                <Menu className="h-5 w-5" strokeWidth={1.75} />
                {t("menu")}
              </button>
            </li>
          </ul>
        </nav>

        {open ? (
          <div className="no-print fixed inset-0 z-40 lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-ink/30"
              aria-label={t("closeMenu")}
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-white p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="font-semibold">{t("goTo")}</p>
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-stone-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="grid gap-x-2 sm:grid-cols-2">{renderNav(false)}</nav>
              <div className="mt-3 space-y-2 rounded-xl bg-stone-50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{displayName}</p>
                    <p className="truncate text-xs text-stone-500">
                      {tenantName} · {branchName}
                    </p>
                  </div>
                  {signOut}
                </div>
                <Link
                  href={`/${branch}/account/security`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-deep underline-offset-2 hover:underline"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t("accountSecurity")}
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </ConfirmProvider>
  );
}

function NavLink({
  href,
  label,
  hint,
  tone,
  icon,
  active,
  compact,
}: {
  href: string;
  label: string;
  hint: string;
  tone: string;
  icon: keyof typeof ICONS;
  active: boolean;
  compact: boolean;
}) {
  const Icon = ICONS[icon];
  return (
    <Link
      href={href}
      title={compact ? `${label} — ${hint}` : hint}
      aria-label={compact ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-lg text-sm",
        compact ? "justify-center" : "px-2",
        active ? "bg-teal-50 font-medium text-teal-deep" : "text-stone-700 hover:bg-stone-100",
      )}
    >
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
          TONE_CLASS[tone] ?? "bg-teal-100 text-teal-800",
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={2} />
      </span>
      {compact ? null : <span className="truncate">{label}</span>}
    </Link>
  );
}
