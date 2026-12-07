import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ForbiddenScreen } from "@/components/staff/forbidden";
import { EmptyState, Notice, PageHeader, Panel, StatTile, TableShell } from "@/components/staff/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSalesTaxReport } from "@/modules/reporting";
import { bangkokBusinessDate, ForbiddenError, formatSatangTh, formatThaiDate } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";

export default async function SalesTaxReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ branch: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { branch } = await params;
  const { month } = await searchParams;
  const yearMonth = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : bangkokBusinessDate().slice(0, 7);
  const t = await getTranslations("salesTax");

  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      return { ok: true as const, report: await getSalesTaxReport(ctx, yearMonth) };
    } catch (err) {
      if (err instanceof ForbiddenError) return { ok: false as const };
      throw err;
    }
  });
  if (!result.ok) {
    return <ForbiddenScreen title={t("title")} hint={t("forbidden")} />;
  }
  const { report } = result;
  const money = (satang: number) => formatSatangTh(satang);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")}>
        <form method="get" className="flex flex-wrap items-center gap-2">
          <Input type="month" name="month" defaultValue={yearMonth} aria-label={t("month")} className="w-40" />
          <Button type="submit" variant="outline" size="sm">
            {t("show")}
          </Button>
        </form>
        <a
          href={`/${branch}/billing/tax-report/csv?month=${yearMonth}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Download className="h-4 w-4" />
          {t("downloadCsv")}
        </a>
      </PageHeader>

      {!report.seller.isVatRegistered ? <Notice tone="warn">{t("notVatRegistered")}</Notice> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t("totals.base")} value={money(report.totals.baseSatang)} />
        <StatTile label={t("totals.vat")} value={money(report.totals.vatSatang)} tone="amber" />
        <StatTile label={t("totals.exempt")} value={money(report.totals.exemptSatang)} />
        <StatTile label={t("totals.total")} value={money(report.totals.totalSatang)} tone="teal" />
      </div>

      <Panel
        title={t("counts", {
          invoices: report.invoiceCount,
          voids: report.voidCount,
          creditNotes: report.creditNoteCount,
        })}
        flush
      >
        {report.rows.length === 0 ? (
          <div className="p-4">
            <EmptyState title={t("emptyTitle")} hint={t("emptyHint")} />
          </div>
        ) : (
          <TableShell>
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("col.date")}</th>
                  <th>{t("col.number")}</th>
                  <th>{t("col.buyer")}</th>
                  <th className="num">{t("col.base")}</th>
                  <th className="num">{t("col.vat")}</th>
                  <th className="num">{t("col.total")}</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={`${r.kind}-${r.number}`}>
                    <td className="whitespace-nowrap tabular-nums">
                      {formatThaiDate(new Date(`${r.date}T12:00:00+07:00`))}
                    </td>
                    <td>
                      <span className="font-medium text-ink">{r.number}</span>
                      {r.voided ? (
                        <span className="ml-2 text-xs font-semibold text-rose-700">{t("voided")}</span>
                      ) : null}
                      {r.refNumber ? (
                        <span className="block text-xs text-stone-500">{t("creditFor", { number: r.refNumber })}</span>
                      ) : null}
                    </td>
                    <td>
                      {r.buyerName}
                      {r.buyerTaxId ? <span className="block text-xs text-stone-500">{r.buyerTaxId}</span> : null}
                    </td>
                    <td className="num">{money(r.baseSatang)}</td>
                    <td className="num">{money(r.vatSatang)}</td>
                    <td className="num">{money(r.totalSatang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
      </Panel>
    </div>
  );
}
