import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ForbiddenScreen } from "@/components/staff/forbidden";
import { EmptyState, PageHeader, Panel, StatTile, TableShell } from "@/components/staff/ui";
import { buttonVariants } from "@/components/ui/button";
import { resolveLocale, type AppLocale } from "@/lib/i18n/locale";
import { getStockAlerts, type ExpiryBand } from "@/modules/inventory";
import { ForbiddenError, formatThaiDate } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";

const BAND_CLASS: Record<ExpiryBand, string> = {
  EXPIRED: "bg-rose-100 text-rose-800",
  WITHIN_30: "bg-orange-100 text-orange-900",
  WITHIN_60: "bg-amber-100 text-amber-900",
};

function formatExpiryDate(ymd: string, locale: AppLocale): string {
  const date = new Date(`${ymd}T00:00:00+07:00`);
  if (locale === "th") return formatThaiDate(date);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function StockAlertsPage({
  params,
}: {
  params: Promise<{ branch: string }>;
}) {
  const { branch } = await params;
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      const alerts = await getStockAlerts(ctx);
      return { ok: true as const, alerts };
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return { ok: false as const };
      }
      throw err;
    }
  });

  const t = await getTranslations("stockAlerts");
  const locale = resolveLocale(await getLocale());

  if (!result.ok) {
    return <ForbiddenScreen title={t("forbiddenTitle")} hint={t("forbiddenHint")} />;
  }

  const { lowStock, expiring } = result.alerts;
  const outCount = lowStock.filter((item) => item.isOut).length;
  const expiredCount = expiring.filter((item) => item.band === "EXPIRED").length;

  const bandLabel = (band: ExpiryBand) => {
    if (band === "EXPIRED") return t("bandExpired");
    if (band === "WITHIN_30") return t("bandWithin30");
    return t("bandWithin60");
  };

  const daysText = (daysLeft: number) => {
    if (daysLeft < 0) return t("expiredDaysAgo", { days: Math.abs(daysLeft) });
    if (daysLeft === 0) return t("expiresToday");
    return t("daysLeft", { days: daysLeft });
  };

  return (
    <div className="space-y-4">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")}>
        <Link href={`/${branch}/inventory`} className={buttonVariants({ variant: "outline" })}>
          {t("backToInventory")}
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t("lowStockTitle")}
          value={lowStock.length}
          tone={lowStock.length > 0 ? "amber" : "default"}
          hint={t("lowStockCount", { count: lowStock.length })}
        />
        <StatTile
          label={t("badgeOut")}
          value={outCount}
          tone={outCount > 0 ? "rose" : "default"}
        />
        <StatTile
          label={t("expiringTitle")}
          value={expiring.length}
          tone={expiring.length > 0 ? "coral" : "default"}
          hint={t("expiringCount", { count: expiring.length })}
        />
        <StatTile
          label={t("bandExpired")}
          value={expiredCount}
          tone={expiredCount > 0 ? "rose" : "default"}
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Panel
          title={t("lowStockTitle")}
          actions={<span className="text-xs text-stone-500">{t("lowStockCount", { count: lowStock.length })}</span>}
          flush
        >
          {lowStock.length === 0 ? (
            <div className="p-4">
              <EmptyState title={t("lowStockEmptyTitle")} hint={t("lowStockEmptyHint")} />
            </div>
          ) : (
            <TableShell>
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="hidden md:table-cell">{t("colCode")}</th>
                    <th>{t("colName")}</th>
                    <th className="num">{t("colOnHand")}</th>
                    <th className="num hidden sm:table-cell">{t("colReorderPoint")}</th>
                    <th className="num">{t("colSuggestedOrder")}</th>
                    <th className="num">{t("colStatus")}</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((item) => (
                    <tr key={item.productId}>
                      <td className="hidden font-mono text-xs text-stone-600 md:table-cell">{item.productCode}</td>
                      <td className="font-medium text-ink">
                        {item.productName}
                        <span className="block font-mono text-xs text-stone-500 md:hidden">{item.productCode}</span>
                      </td>
                      <td className="num font-medium">
                        {item.onHandBase} {item.baseUnit}
                      </td>
                      <td className="num hidden text-stone-600 sm:table-cell">
                        {item.reorderPointBase} {item.baseUnit}
                      </td>
                      <td className="num font-medium text-teal">
                        {item.suggestedOrderBase} {item.baseUnit}
                      </td>
                      <td className="num">
                        {item.isOut ? (
                          <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-rose-100 px-2 text-xs font-medium text-rose-800">
                            {t("badgeOut")}
                          </span>
                        ) : (
                          <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">
                            {t("badgeLow")}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          )}
        </Panel>

        <Panel
          title={t("expiringTitle")}
          actions={<span className="text-xs text-stone-500">{t("expiringCount", { count: expiring.length })}</span>}
          flush
        >
          {expiring.length === 0 ? (
            <div className="p-4">
              <EmptyState title={t("expiringEmptyTitle")} hint={t("expiringEmptyHint")} />
            </div>
          ) : (
            <TableShell>
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="hidden md:table-cell">{t("colLot")}</th>
                    <th>{t("colProduct")}</th>
                    <th className="num">{t("colOnHand")}</th>
                    <th>{t("colExpiryDate")}</th>
                    <th className="hidden sm:table-cell">{t("colDaysLeft")}</th>
                    <th className="num">{t("colStatus")}</th>
                  </tr>
                </thead>
                <tbody>
                  {expiring.map((item) => (
                    <tr key={item.lotId}>
                      <td className="hidden font-mono text-xs text-stone-600 md:table-cell">{item.lotNo}</td>
                      <td>
                        <span className="font-medium text-ink">{item.productName}</span>
                        <span className="block text-xs text-stone-500">{item.productCode}</span>
                      </td>
                      <td className="num font-medium">
                        {item.qtyBase} {item.baseUnit}
                      </td>
                      <td className="whitespace-nowrap tabular-nums">{formatExpiryDate(item.expiryDate, locale)}</td>
                      <td className="hidden whitespace-nowrap tabular-nums text-stone-600 sm:table-cell">
                        {daysText(item.daysLeft)}
                      </td>
                      <td className="num">
                        <span
                          className={`inline-flex h-6 items-center whitespace-nowrap rounded-full px-2 text-xs font-medium ${BAND_CLASS[item.band]}`}
                        >
                          {bandLabel(item.band)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          )}
        </Panel>
      </div>
    </div>
  );
}
