import Link from "next/link";
import { cn } from "@/lib/utils";
import { labelOf } from "./labels";

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        {eyebrow ? <p className="text-xs font-medium text-coral">{eyebrow}</p> : null}
        <h1 className="text-xl font-semibold tracking-tight text-ink lg:text-[1.375rem]">{title}</h1>
        {description ? <p className="mt-0.5 max-w-3xl text-sm text-stone-500">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

/** การ์ดเนื้อหาที่มีหัวข้อและปุ่มด้านขวา — ใช้แทน `<div className="clinic-card p-5">` + หัวข้อเอง */
export function Panel({
  title,
  actions,
  className,
  bodyClassName,
  flush,
  children,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  /** ไม่ใส่ padding ในตัว (เช่นมีตารางเต็มกว้าง) */
  flush?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("clinic-card min-w-0", className)}>
      {title || actions ? (
        <div className="flex min-h-11 items-center justify-between gap-3 border-b border-stone-100 px-4 py-2">
          {typeof title === "string" ? <h2 className="text-sm font-semibold text-ink">{title}</h2> : title}
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={cn(flush ? "" : "p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

const STAT_TONE = {
  default: "text-ink",
  teal: "text-teal",
  coral: "text-coral",
  rose: "text-rose-700",
  amber: "text-amber-700",
} as const;

/** ตัวเลขสรุปแบบแน่น สูง ~64px — วางเป็นแถว `grid grid-cols-2 gap-3 lg:grid-cols-4` */
export function StatTile({
  label,
  value,
  hint,
  tone = "default",
  href,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: keyof typeof STAT_TONE;
  href?: string;
  /** พื้นสีแผนก เช่น `DEPARTMENT_SURFACE.boarding` */
  className?: string;
}) {
  const body = (
    <>
      <p className="truncate text-xs font-medium text-stone-500">{label}</p>
      <p className={cn("mt-0.5 text-xl font-semibold tabular-nums leading-tight", STAT_TONE[tone])}>{value}</p>
      {hint ? <p className="mt-0.5 truncate text-xs text-stone-500">{hint}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className={cn("clinic-card block px-4 py-3", className)}>
      {body}
    </Link>
  ) : (
    <div className={cn("clinic-card px-4 py-3", className)}>{body}</div>
  );
}

/** กรอบตารางที่เลื่อนแนวนอนได้บนจอแคบ ใช้คู่กับ `<table className="data-table">` */
export function TableShell({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("overflow-x-auto", className)}>{children}</div>;
}

/** แถบค้นหา/ตัวกรอง/ปุ่มหลักเหนือรายการ */
export function Toolbar({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex flex-wrap items-center gap-2", className)}>{children}</div>;
}

export function EmptyState({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="clinic-card px-4 py-6 text-center">
      <p className="font-medium text-ink">{title}</p>
      {hint ? <p className="mt-1 text-sm text-stone-500">{hint}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}

export function Notice({
  tone = "error",
  children,
}: {
  tone?: "error" | "ok" | "warn";
  children: React.ReactNode;
}) {
  const cls =
    tone === "ok"
      ? "bg-emerald-50 text-emerald-800"
      : tone === "warn"
        ? "bg-amber-50 text-amber-900"
        : "bg-rose-50 text-rose-800";
  return <p className={cn("rounded-lg px-3 py-2 text-sm", cls)}>{children}</p>;
}

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("block space-y-1 text-sm", className)}>
      <span className="font-medium text-ink">{label}</span>
      {children}
      {hint ? <span className="block text-sm text-stone-500">{hint}</span> : null}
    </label>
  );
}

const BADGE_TONE: Record<string, string> = {
  WAITING: "bg-amber-100 text-amber-900",
  IN_PROGRESS: "bg-sky-100 text-sky-900",
  PENDING_RESULT: "bg-violet-100 text-violet-900",
  READY_TO_BILL: "bg-emerald-100 text-emerald-900",
  READY_FOR_PICKUP: "bg-emerald-100 text-emerald-900",
  DRYING: "bg-orange-100 text-orange-900",
  CHECKED_IN: "bg-sky-100 text-sky-900",
  REQUESTED: "bg-amber-100 text-amber-900",
  CONFIRMED: "bg-teal-100 text-teal-900",
  ACTIVE: "bg-rose-100 text-rose-900",
  PARTIALLY_DISPENSED: "bg-orange-100 text-orange-900",
  OPEN: "bg-amber-100 text-amber-900",
  PAID: "bg-emerald-100 text-emerald-900",
  ISSUED: "bg-teal-100 text-teal-900",
  COMPLETED: "bg-stone-100 text-stone-600",
  CLOSED: "bg-stone-100 text-stone-600",
  CANCELLED: "bg-stone-100 text-stone-500",
  VOID: "bg-stone-100 text-stone-500",
  NO_SHOW: "bg-rose-100 text-rose-800",
  EMERGENCY: "bg-rose-100 text-rose-800",
};

export function StatusBadge({
  value,
  map,
  className,
}: {
  value: string;
  map: Record<string, string>;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center whitespace-nowrap rounded-full px-2 text-xs font-medium",
        BADGE_TONE[value] ?? "bg-stone-100 text-stone-700",
        className,
      )}
    >
      {labelOf(map, value)}
    </span>
  );
}

export function AlertChip({ labels }: { labels: string[] }) {
  if (labels.length === 0) return null;
  return (
    <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-800">
      แพ้ยา / เตือน: {labels.join(" · ")}
    </p>
  );
}
