import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { notFound } from "next/navigation";
import { INVOICE_STATUS } from "@/components/staff/labels";
import { PageHeader, Panel, StatusBadge, TableShell } from "@/components/staff/ui";
import { buttonVariants } from "@/components/ui/button";
import { getOwnerProfile } from "@/modules/crm";
import { BusinessError, formatSatangTh } from "@/modules/shared";
import { formatThaiDate } from "@/modules/shared/date";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";

export default async function OwnerProfilePage({
  params,
}: {
  params: Promise<{ branch: string; ownerId: string }>;
}) {
  const { branch, ownerId } = await params;
  const owner = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      return await getOwnerProfile(ctx, ownerId);
    } catch (err) {
      if (err instanceof BusinessError) notFound();
      throw err;
    }
  });
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ทะเบียนลูกค้า"
        title={owner.name}
        description={[owner.code, owner.phone].filter(Boolean).join(" · ")}
      >
        <Link
          href={`/${branch}/reception?q=${encodeURIComponent(owner.phone ?? owner.name)}`}
          className={buttonVariants({ variant: "coral" })}
        >
          <Stethoscope className="h-4 w-4" />
          เปิดเคส
        </Link>
      </PageHeader>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel title={`สัตว์เลี้ยง · ${owner.pets.length}`} flush>
          {owner.pets.length === 0 ? (
            <p className="px-4 py-4 text-sm text-stone-500">ยังไม่มีสัตว์ในทะเบียน</p>
          ) : (
            <TableShell>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ชื่อ</th>
                    <th>ชนิด</th>
                    <th className="num">น้ำหนัก (กก.)</th>
                    <th className="hidden md:table-cell">คำเตือน</th>
                  </tr>
                </thead>
                <tbody>
                  {owner.pets.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link
                          href={`/${branch}/pets/${p.id}`}
                          className="font-medium text-ink hover:text-teal hover:underline"
                        >
                          {p.name}
                        </Link>
                        <span className="ml-2 text-xs text-stone-400">{p.code}</span>
                      </td>
                      <td className="text-stone-600">{p.speciesNameTh}</td>
                      <td className="num">{p.currentWeightKg ?? "—"}</td>
                      <td className="hidden md:table-cell">
                        {p.alerts.length > 0 ? (
                          <span className="text-xs font-medium text-rose-700">
                            {p.alerts.map((a) => a.label).join(" · ")}
                          </span>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          )}
        </Panel>

        <div className="min-w-0 space-y-3">
          <Panel title="ใบเสร็จล่าสุด" flush>
            {owner.invoices.length === 0 ? (
              <p className="px-4 py-3 text-sm text-stone-500">ยังไม่มีใบเสร็จ</p>
            ) : (
              <TableShell>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>เลขที่</th>
                      <th>วันที่</th>
                      <th className="num">ยอด</th>
                      <th>สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {owner.invoices.map((i) => (
                      <tr key={i.id}>
                        <td className="whitespace-nowrap">
                          <Link href={`/${branch}/pos?invoice=${i.id}`} className="hover:text-teal hover:underline">
                            {i.number}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap text-stone-500">{formatThaiDate(new Date(i.issuedAt))}</td>
                        <td className="num">{formatSatangTh(i.grandTotalSatang)}</td>
                        <td>
                          <StatusBadge value={i.status} map={INVOICE_STATUS} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableShell>
            )}
          </Panel>

          <Panel title="ข้อมูลติดต่อ">
            <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              <dt className="text-stone-500">รหัส</dt>
              <dd className="text-ink">{owner.code}</dd>
              <dt className="text-stone-500">เบอร์โทร</dt>
              <dd className="tabular-nums text-ink">{owner.phone ?? "—"}</dd>
              <dt className="text-stone-500">อีเมล</dt>
              <dd className="truncate text-ink">{owner.email ?? "—"}</dd>
              <dt className="text-stone-500">ที่อยู่</dt>
              <dd className="text-ink">{owner.address ?? "—"}</dd>
              {owner.taxId ? (
                <>
                  <dt className="text-stone-500">เลขผู้เสียภาษี</dt>
                  <dd className="tabular-nums text-ink">{owner.taxId}</dd>
                </>
              ) : null}
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
