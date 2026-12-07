import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { ENCOUNTER_STATUS, ENCOUNTER_TYPE, PET_SEX, labelOf } from "@/components/staff/labels";
import { AlertChip, PageHeader, Panel, StatusBadge, TableShell } from "@/components/staff/ui";
import { buttonVariants } from "@/components/ui/button";
import { getPetProfile } from "@/modules/crm";
import { listVaccineProducts } from "@/modules/clinical";
import { bangkokBusinessDate, BusinessError } from "@/modules/shared";
import { formatThaiDate, formatThaiDateTime } from "@/modules/shared/date";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { buildAbility } from "@/server/policy/ability";
import { VaccinationForm } from "./vaccination-form";

export default async function PetProfilePage({
  params,
}: {
  params: Promise<{ branch: string; petId: string }>;
}) {
  const { branch, petId } = await params;
  const { pet, vaccineProducts } = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      const pet = await getPetProfile(ctx, petId);
      const vaccineProducts = buildAbility(ctx.actor).can("clinical:sign", ctx) ? await listVaccineProducts(ctx) : null;
      return { pet, vaccineProducts };
    } catch (err) {
      if (err instanceof BusinessError) notFound();
      throw err;
    }
  });
  const t = await getTranslations("vaccines");
  const format = await getFormatter();
  const dateLabel = (value: string) => format.dateTime(new Date(value), { dateStyle: "medium", timeZone: "Asia/Bangkok" });
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={pet.code}
        title={pet.name}
        description={`${pet.speciesNameTh}${pet.breedNameTh ? ` · ${pet.breedNameTh}` : ""} · ${labelOf(PET_SEX, pet.sex)}${pet.isNeutered ? " · ทำหมันแล้ว" : ""}`}
      >
        <Link
          href={`/${branch}/reception?q=${encodeURIComponent(pet.name)}`}
          className={buttonVariants({ variant: "coral" })}
        >
          เปิดเคส
        </Link>
      </PageHeader>

      <AlertChip labels={pet.alerts.map((a) => a.label)} />

      <div className="grid gap-3 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-3">
          <Panel>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm xl:grid-cols-1">
              <div>
                <dt className="text-xs text-stone-500">เจ้าของ</dt>
                <dd>
                  <Link href={`/${branch}/clients/${pet.owner.id}`} className="font-medium text-ink hover:text-teal hover:underline">
                    {pet.owner.name}
                  </Link>
                </dd>
                <dd className="tabular-nums text-stone-500">{pet.owner.phone ?? "ไม่มีเบอร์"}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">น้ำหนักล่าสุด</dt>
                <dd className="text-xl font-semibold tabular-nums">{pet.currentWeightKg ?? "—"} กก.</dd>
              </div>
            </dl>
          </Panel>
          <Panel title="ประวัติน้ำหนัก" flush>
            {pet.weights.length === 0 ? (
              <p className="px-4 py-3 text-sm text-stone-400">ยังไม่มีบันทึก</p>
            ) : (
              <table className="data-table">
                <tbody>
                  {pet.weights.map((w) => (
                    <tr key={w.measuredAt}>
                      <td className="text-stone-600">{formatThaiDate(new Date(w.measuredAt))}</td>
                      <td className="num font-medium">{w.weightKg} กก.</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-3">
          <Panel
            title={t("history")}
            actions={
              vaccineProducts ? (
                <VaccinationForm
                  branch={branch}
                  petId={pet.id}
                  products={vaccineProducts}
                  defaultDueDate={new Date(Date.parse(`${bangkokBusinessDate()}T00:00:00Z`) + 365 * 86_400_000).toISOString().slice(0, 10)}
                />
              ) : null
            }
            flush
          >
            {pet.vaccinations.length === 0 ? (
              <p className="px-4 py-3 text-sm text-stone-500">{t("emptyHistory")}</p>
            ) : (
              <TableShell>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t("colVaccine")}</th>
                      <th className="num">วันที่ฉีด</th>
                      <th className="num">{t("colDue")}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {pet.vaccinations.map((v) => (
                      <tr key={v.id}>
                        <td className="min-w-36 font-medium">{v.name}</td>
                        <td className="num text-stone-600">{dateLabel(v.administeredAt)}</td>
                        <td className="num text-stone-600">{v.nextDueAt ? dateLabel(v.nextDueAt) : "—"}</td>
                        <td className="text-right">
                          <Link
                            href={`/${branch}/pets/${pet.id}/vaccinations/${v.id}`}
                            className="whitespace-nowrap text-sm text-teal-800 hover:underline"
                          >
                            {t("printCertificate")}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableShell>
            )}
          </Panel>

          <Panel title="เคสย้อนหลัง" flush>
            {pet.encounters.length === 0 ? (
              <p className="px-4 py-3 text-sm text-stone-400">ยังไม่เคยมาตรวจ</p>
            ) : (
              <TableShell>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>เลขเคส</th>
                      <th>อาการที่มา</th>
                      <th>ประเภท</th>
                      <th>สถานะ</th>
                      <th className="num">มาเมื่อ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pet.encounters.map((e) => (
                      <tr key={e.id}>
                        <td className="whitespace-nowrap">
                          <Link href={`/${branch}/encounters/${e.id}`} className="font-medium text-ink hover:text-teal hover:underline">
                            {e.number}
                          </Link>
                        </td>
                        <td className="max-w-sm truncate text-stone-600">{e.chiefComplaint ?? "—"}</td>
                        <td>
                          <StatusBadge value={e.type} map={ENCOUNTER_TYPE} />
                        </td>
                        <td>
                          <StatusBadge value={e.status} map={ENCOUNTER_STATUS} />
                        </td>
                        <td className="num text-stone-500">{formatThaiDateTime(new Date(e.arrivedAt))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableShell>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
