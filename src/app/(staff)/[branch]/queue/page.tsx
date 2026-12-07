import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { ENCOUNTER_TYPE, labelOf } from "@/components/staff/labels";
import { RefreshButton, WaitMinutes } from "@/components/staff/live";
import { PageHeader } from "@/components/staff/ui";
import { buttonVariants } from "@/components/ui/button";
import { listWhiteboard } from "@/modules/clinical";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";

const COLS = [
  { key: "WAITING", title: "รอตรวจ", tone: "border-amber-200 bg-amber-50/70" },
  { key: "IN_PROGRESS", title: "กำลังตรวจ", tone: "border-sky-200 bg-sky-50/70" },
  { key: "PENDING_RESULT", title: "รอผล", tone: "border-violet-200 bg-violet-50/70" },
  { key: "READY_TO_BILL", title: "รอชำระเงิน", tone: "border-emerald-200 bg-emerald-50/70" },
] as const;

export default async function QueuePage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const rows = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    return listWhiteboard(ctx);
  });
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="กระดานคิว"
        title={rows.length === 0 ? "วันนี้ยังไม่มีเคสเปิด" : `วันนี้มี ${rows.length} เคสที่ยังไม่ปิด`}
        description="กดการ์ดเพื่อเข้าห้องตรวจ · สีแดงคือรอเกิน 20 นาที"
      >
        <RefreshButton label="รีเฟรชคิว" />
        <Link href={`/${branch}/reception`} className={buttonVariants({ variant: "coral" })}>
          <Stethoscope className="h-4 w-4" />
          เปิดเคส
        </Link>
      </PageHeader>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {COLS.map((col) => {
          const items = rows.filter((r) => r.status === col.key);
          return (
            <section key={col.key} className={`rounded-xl border p-3 ${col.tone}`}>
              <h2 className="mb-2 flex items-center justify-between text-sm font-semibold text-ink">
                <span>{col.title}</span>
                <span className="tabular-nums text-xs font-medium text-stone-500">{items.length}</span>
              </h2>
              {items.length === 0 ? (
                <p className="py-1 text-sm text-stone-500">ไม่มีเคส</p>
              ) : (
                <ul className="space-y-2">
                  {items.map((enc) => (
                    <li key={enc.id}>
                      <Link
                        href={`/${branch}/encounters/${enc.id}`}
                        className="clinic-card block p-3 hover:ring-2 hover:ring-teal/30"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="min-w-0 truncate text-sm font-medium text-ink">
                            {enc.petName}{" "}
                            <span className="font-normal text-stone-500">{enc.speciesNameTh}</span>
                          </p>
                          <span className="shrink-0 text-xs tabular-nums text-stone-500">
                            <WaitMinutes iso={enc.arrivedAt} prefix="" />
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-stone-500">
                          {enc.ownerName} · {labelOf(ENCOUNTER_TYPE, enc.type)} · {enc.number}
                        </p>
                        {enc.chiefComplaint ? (
                          <p className="mt-0.5 truncate text-xs text-stone-600">{enc.chiefComplaint}</p>
                        ) : null}
                        {enc.alerts.length > 0 ? (
                          <p className="mt-1 truncate text-xs font-medium text-rose-700">
                            {enc.alerts.map((a) => a.label).join(" · ")}
                          </p>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
