import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { DocLabel } from "@/components/staff/doc-label";
import { Notice } from "@/components/staff/ui";
import { getVaccinationCertificate } from "@/modules/clinical";
import { BusinessError, formatThaiDate } from "@/modules/shared";
import { buildAbility } from "@/server/policy/ability";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { CertificateButton } from "./certificate-button";

export default async function VaccinationCertificatePage({ params }: {
  params: Promise<{ branch: string; petId: string; id: string }>;
}) {
  const { branch, petId, id } = await params;
  if (!z.uuid().safeParse(petId).success || !z.uuid().safeParse(id).success) notFound();
  const t = await getTranslations("vaccines");
  const result = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    if (!buildAbility(ctx.actor).can("patient:read")) return null;
    try {
      const certificate = await getVaccinationCertificate(ctx, id, petId);
      const canIssue = ctx.branchId === certificate.branch.id
        && buildAbility(ctx.actor).can("clinical:sign", { branchId: certificate.branch.id });
      return { ...certificate, canIssue };
    } catch (err) {
      if (err instanceof BusinessError && err.code === "VACCINATION_NOT_FOUND") notFound();
      throw err;
    }
  });
  if (!result) return <Notice>{t("errors.FORBIDDEN")}</Notice>;

  const { vaccination: v, clinic, branch: clinicBranch, administrator, canIssue } = result;
  const { pet } = v;
  const ownerName = [pet.owner.firstName, pet.owner.lastName].filter(Boolean).join(" ");
  const fields = [
    ["number", v.certificateNo],
    ["clinic", clinic.displayName],
    ["branch", clinicBranch.name],
    ["owner", ownerName],
    ["pet", pet.name],
    ["species", pet.species.nameTh],
    ["breed", pet.breed?.nameTh],
    ["sex", <DocLabel key="sexValue" document="vaccinationCertificate" name={`sex${pet.sex}`} />],
    ["birthDate", pet.birthDate && formatThaiDate(pet.birthDate)],
    ["microchip", pet.microchipNo],
    ["vaccine", v.vaccineName],
    ["lot", v.lotNo],
    ["expiry", v.expiryDate && formatThaiDate(v.expiryDate)],
    ["administeredDate", formatThaiDate(v.administeredAt)],
    ["nextDueDate", v.nextDueAt && formatThaiDate(v.nextDueAt)],
    ["administeredBy", administrator?.user.displayName],
    ["licenseNo", administrator?.licenseNo],
  ] as const;

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <Link href={`/${branch}/pets/${petId}`} className="py-2 text-sm text-teal-800 underline underline-offset-4">
          {t("backToPet")}
        </Link>
        <CertificateButton branch={branch} petId={petId} id={id} issued={Boolean(v.certificateNo)} canIssue={canIssue} />
      </div>
      <article className={`clinic-card mx-auto max-w-2xl p-5 sm:p-8${v.certificateNo ? "" : " no-print"}`}>
        <h1 className="text-center text-2xl font-semibold">
          <DocLabel document="vaccinationCertificate" name="title" />
        </h1>
        <dl className="mt-6 grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-x-4 gap-y-3 text-sm">
          {fields.filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="font-medium"><DocLabel document="vaccinationCertificate" name={label} /></dt>
              <dd className="wrap-break-word">{value}</dd>
            </div>
          ))}
        </dl>
      </article>
    </div>
  );
}
