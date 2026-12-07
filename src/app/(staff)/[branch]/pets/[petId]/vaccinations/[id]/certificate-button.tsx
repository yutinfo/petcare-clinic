"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Notice } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { issueVaccinationCertificateAction } from "../../vaccination-actions";

export function CertificateButton({ branch, petId, id, issued, canIssue }: {
  branch: string;
  petId: string;
  id: string;
  issued: boolean;
  canIssue: boolean;
}) {
  const t = useTranslations("vaccines");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  if (issued) {
    return <Button type="button" onClick={() => window.print()}>{t("printCertificate")}</Button>;
  }
  if (!canIssue) return <p className="text-sm text-stone-600">{t("issueUnavailable")}</p>;
  return (
    <div className="space-y-2">
      <Button type="button" disabled={pending} onClick={() => start(async () => {
        setError(undefined);
        const result = await issueVaccinationCertificateAction(branch, petId, id);
        if (!result.ok) setError(result.message);
      })}>
        {pending ? t("issuing") : t("issueCertificate")}
      </Button>
      <div aria-live="polite">{error ? <Notice>{error}</Notice> : null}</div>
    </div>
  );
}
