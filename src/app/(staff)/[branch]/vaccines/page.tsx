import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { EmptyState, Notice, PageHeader, Panel, TableShell } from "@/components/staff/ui";
import { cn } from "@/lib/utils";
import { listDueVaccinations } from "@/modules/clinical";
import { ForbiddenError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";

const filters = ["7", "30", "overdue"] as const;

export default async function VaccinesPage({ params, searchParams }: {
  params: Promise<{ branch: string }>;
  searchParams: Promise<{ due?: string | string[] }>;
}) {
  const { branch } = await params;
  const { due } = await searchParams;
  const filter = due === "30" || due === "overdue" ? due : "7";
  const t = await getTranslations("vaccines");
  const format = await getFormatter();
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      return await listDueVaccinations(ctx, { withinDays: filter === "30" ? 30 : 7 });
    } catch (err) {
      if (err instanceof ForbiddenError) return null;
      throw err;
    }
  });
  if (!result) return <Notice>{t("errors.FORBIDDEN")}</Notice>;
  const rows = result.filter((row) => filter === "overdue" ? row.daysLeft < 0 : row.daysLeft >= 0);

  return (
    <div className="space-y-4">
      <PageHeader title={t("dueTitle")} description={t("dueDescription")}>
        <nav aria-label={t("dueTitle")} className="no-print inline-flex rounded-lg border border-stone-200 bg-white p-0.5">
          {filters.map((value) => (
            <Link
              key={value}
              href={`/${branch}/vaccines?due=${value}`}
              aria-current={filter === value ? "page" : undefined}
              className={cn(
                "touch-target inline-flex h-8 items-center rounded-md px-3 text-sm font-medium",
                filter === value ? "bg-teal text-white" : "text-stone-600 hover:bg-stone-100",
              )}
            >
              {t(`filters.${value}`)}
            </Link>
          ))}
        </nav>
      </PageHeader>
      {rows.length === 0 ? (
        <EmptyState title={t("emptyDue")} />
      ) : (
        <Panel flush>
          <TableShell>
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("colPet")}</th>
                  <th>{t("colVaccine")}</th>
                  <th>{t("colOwner")}</th>
                  <th>{t("colPhone")}</th>
                  <th className="num">{t("colDue")}</th>
                  <th className="num">{t("colStatus")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link href={`/${branch}/pets/${row.petId}`} className="font-medium text-ink hover:text-teal hover:underline">
                        {row.petName}
                      </Link>
                    </td>
                    <td className="text-stone-600">{row.vaccineName}</td>
                    <td className="text-stone-600">{row.ownerName}</td>
                    <td className="whitespace-nowrap">
                      {row.phone ? (
                        <a href={`tel:${row.phone}`} className="tabular-nums text-teal-800 hover:underline">
                          {row.phone}
                        </a>
                      ) : (
                        <span className="text-stone-400">{t("noPhone")}</span>
                      )}
                    </td>
                    <td className="num text-stone-600">
                      {format.dateTime(new Date(`${row.nextDueDate}T00:00:00Z`), { dateStyle: "medium", timeZone: "Asia/Bangkok" })}
                    </td>
                    <td className={cn("num", row.daysLeft < 0 ? "font-medium text-rose-700" : row.daysLeft <= 3 ? "text-amber-700" : "text-stone-600")}>
                      {row.daysLeft < 0
                        ? t("overdueDays", { days: -row.daysLeft })
                        : row.daysLeft === 0
                          ? t("dueToday")
                          : t("daysLeft", { days: row.daysLeft })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </Panel>
      )}
    </div>
  );
}
