import Link from "next/link";
import { Banknote, Stethoscope } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ENCOUNTER_STATUS, waitMinutes } from "@/components/staff/labels";
import { DEPARTMENT_SURFACE } from "@/components/staff/nav";
import { WaitMinutes } from "@/components/staff/live";
import { EmptyState, PageHeader, Panel, StatTile, StatusBadge, TableShell } from "@/components/staff/ui";
import { buttonVariants } from "@/components/ui/button";
import { listWaitingEncounters } from "@/modules/clinical";
import { formatSatang } from "@/lib/i18n/format";
import { resolveLocale } from "@/lib/i18n/locale";
import { getBranchDashboard } from "@/modules/reporting";
import { auth } from "@/server/auth/config";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";

export default async function BranchHomePage({
  params,
}: {
  params: Promise<{ branch: string }>;
}) {
  const { branch } = await params;
  const { session, dash, waiting } = await loadOrLogin(async () => {
    const [ctx, session] = await Promise.all([getStaffContext(branch), auth()]);
    const [dash, waiting] = await Promise.all([getBranchDashboard(ctx), listWaitingEncounters(ctx)]);
    return { session, dash, waiting };
  });
  const t = await getTranslations("dashboard");
  const status = await getTranslations("enum.EncounterStatus");
  const locale = resolveLocale(await getLocale());
  const hour = new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Bangkok" });
  const period = Number(hour) < 12 ? "morning" : Number(hour) < 17 ? "afternoon" : "evening";
  const name = session?.user.displayName ?? "";
  const overdue = waiting.filter((w) => waitMinutes(w.arrivedAt) >= 20).length;
  const statusLabels = Object.fromEntries(
    Object.keys(ENCOUNTER_STATUS).map((key) => [key, status(key as keyof typeof ENCOUNTER_STATUS)]),
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={name ? t(period, { name }) : t(`${period}Plain`)}
        description={t("description")}
      >
        <Link href={`/${branch}/reception`} className={buttonVariants({ variant: "coral" })}>
          <Stethoscope className="h-4 w-4" />
          {t("newWalkIn")}
        </Link>
        <Link href={`/${branch}/pos`} className={buttonVariants()}>
          <Banknote className="h-4 w-4" />
          {t("goPos")}
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile
          href={`/${branch}/queue`}
          label={t("waiting")}
          value={dash.waiting}
          tone={overdue > 0 ? "rose" : "amber"}
          hint={overdue > 0 ? t("overdue", { count: overdue }) : t("waitingHint")}
        />
        <StatTile href={`/${branch}/queue`} label={t("inProgress")} value={dash.inProgress} hint={t("inProgressHint")} />
        <StatTile
          href={`/${branch}/pos`}
          label={t("readyToBill")}
          value={dash.readyToBill}
          tone={dash.readyToBill > 0 ? "coral" : "default"}
          hint={t("readyToBillHint")}
        />
        <StatTile
          href={`/${branch}/pos`}
          label={t("revenue")}
          value={formatSatang(dash.todayRevenueSatang, locale)}
          tone="teal"
          hint={t("revenueHint")}
        />
        <StatTile
          href={`/${branch}/boarding`}
          label={t("boarding")}
          value={`${dash.boarding}/${dash.kennels}`}
          hint={t("boardingHint")}
          className={DEPARTMENT_SURFACE.boarding}
        />
        <StatTile
          href={`/${branch}/grooming`}
          label={t("grooming")}
          value={dash.grooming}
          hint={t("groomingHint")}
          className={DEPARTMENT_SURFACE.grooming}
        />
      </div>

      <Panel
        title={`${t("queueTitle")} · ${waiting.length}`}
        actions={
          <Link href={`/${branch}/queue`} className="text-sm text-teal hover:underline">
            {t("openQueue")}
          </Link>
        }
        flush
      >
        {waiting.length === 0 ? (
          <div className="p-4">
            <EmptyState title={t("emptyQueue")} hint={t("emptyQueueHint")}>
              <Link href={`/${branch}/reception`} className={buttonVariants({ variant: "coral", size: "sm" })}>
                {t("goReception")}
              </Link>
            </EmptyState>
          </div>
        ) : (
          <TableShell>
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("colCase")}</th>
                  <th>{t("colPet")}</th>
                  <th>{t("colOwner")}</th>
                  <th className="hidden md:table-cell">{t("colComplaint")}</th>
                  <th>{t("colStatus")}</th>
                  <th className="num">{t("colWait")}</th>
                </tr>
              </thead>
              <tbody>
                {waiting.map((enc) => (
                  <tr key={enc.id}>
                    <td className="whitespace-nowrap text-stone-500">
                      <Link href={`/${branch}/encounters/${enc.id}`} className="hover:text-teal hover:underline">
                        {enc.number}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/${branch}/encounters/${enc.id}`} className="font-medium text-ink hover:text-teal">
                        {enc.petName}
                      </Link>{" "}
                      <span className="text-stone-500">{enc.speciesNameTh}</span>
                    </td>
                    <td className="text-stone-600">{enc.ownerName}</td>
                    <td className="hidden max-w-xs truncate text-stone-600 md:table-cell">{enc.chiefComplaint ?? "—"}</td>
                    <td>
                      <StatusBadge value={enc.status} map={statusLabels} />
                    </td>
                    <td className="num">
                      <WaitMinutes iso={enc.arrivedAt} prefix="" />
                    </td>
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
