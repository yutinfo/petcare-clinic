"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, Notice, PageHeader, Panel, StatTile } from "@/components/staff/ui";
import {
  beginMfaEnrollmentAction,
  cancelMfaEnrollmentAction,
  confirmMfaEnrollmentAction,
  disableMfaAction,
  regenerateRecoveryCodesAction,
} from "./actions";

export function SecurityPanel({
  branch,
  email,
  initialEnabled,
  initialEnabledAt,
  initialRemainingCodes,
}: {
  branch: string;
  email: string | null;
  initialEnabled: boolean;
  initialEnabledAt: string | null;
  initialRemainingCodes: number;
}) {
  const t = useTranslations("accountSecurity");
  const locale = useLocale();
  const [pending, startTransition] = useTransition();

  const [enabled, setEnabled] = useState(initialEnabled);
  const [enabledAt, setEnabledAt] = useState<string | null>(initialEnabledAt);
  const [remainingCodes, setRemainingCodes] = useState(initialRemainingCodes);

  const [setup, setSetup] = useState<{ formattedSecret: string; qrDataUri: string } | null>(null);
  const [confirmToken, setConfirmToken] = useState("");
  const [oneTimeCodes, setOneTimeCodes] = useState<string[] | null>(null);

  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const [regenOpen, setRegenOpen] = useState(false);
  const [regenToken, setRegenToken] = useState("");
  const [regenError, setRegenError] = useState<string | null>(null);

  const [disableOpen, setDisableOpen] = useState(false);
  const [disableToken, setDisableToken] = useState("");
  const [disableError, setDisableError] = useState<string | null>(null);

  const formattedEnabledAt = enabledAt
    ? new Date(enabledAt).toLocaleString(locale === "en" ? "en-GB" : "th-TH", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Bangkok",
      })
    : "—";

  function handleBeginEnrollment() {
    setNotice(null);
    startTransition(async () => {
      const res = await beginMfaEnrollmentAction({ branch });
      if (!res.ok) {
        setNotice({ tone: "error", text: res.error });
        return;
      }
      setSetup({ formattedSecret: res.formattedSecret, qrDataUri: res.qrDataUri });
      setConfirmToken("");
    });
  }

  function handleCancelEnrollment() {
    setNotice(null);
    setSetup(null);
    setConfirmToken("");
    startTransition(async () => {
      await cancelMfaEnrollmentAction({ branch });
    });
  }

  function handleConfirmEnrollment(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    startTransition(async () => {
      const res = await confirmMfaEnrollmentAction({ branch, token: confirmToken });
      if (!res.ok) {
        setNotice({ tone: "error", text: res.error });
        return;
      }
      setSetup(null);
      setConfirmToken("");
      setEnabled(true);
      setEnabledAt(res.enabledAt);
      setRemainingCodes(res.recoveryCodes.length);
      setOneTimeCodes(res.recoveryCodes);
      setNotice({ tone: "ok", text: t("enabledSuccess") });
    });
  }

  function handleRegenerate(e: React.FormEvent) {
    e.preventDefault();
    setRegenError(null);
    startTransition(async () => {
      const res = await regenerateRecoveryCodesAction({ branch, token: regenToken });
      if (!res.ok) {
        setRegenError(res.error);
        return;
      }
      setRegenOpen(false);
      setRegenToken("");
      setRemainingCodes(res.recoveryCodes.length);
      setOneTimeCodes(res.recoveryCodes);
      setNotice({ tone: "ok", text: t("regeneratedSuccess") });
    });
  }

  function handleDisable(e: React.FormEvent) {
    e.preventDefault();
    setDisableError(null);
    startTransition(async () => {
      const res = await disableMfaAction({ branch, token: disableToken });
      if (!res.ok) {
        setDisableError(res.error);
        return;
      }
      setDisableOpen(false);
      setDisableToken("");
      setEnabled(false);
      setEnabledAt(null);
      setRemainingCodes(0);
      setOneTimeCodes(null);
      setNotice({ tone: "ok", text: t("disabledSuccess") });
    });
  }

  function handleDownloadCodes() {
    if (!oneTimeCodes) return;
    const header = [
      "PetCare Cloud — MFA Recovery Codes",
      email ? `Account: ${email}` : null,
      `Generated: ${new Date().toISOString()}`,
      "",
      ...oneTimeCodes,
      "",
    ]
      .filter((line): line is string => line !== null)
      .join("\n");
    const blob = new Blob([header], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "petcare-mfa-recovery-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")}>
        {!enabled && !setup ? (
          <Button type="button" onClick={handleBeginEnrollment} disabled={pending}>
            <ShieldCheck className="h-4 w-4" />
            {pending ? t("enabling") : t("enableButton")}
          </Button>
        ) : null}
        {enabled ? (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRegenToken("");
                setRegenError(null);
                setRegenOpen(true);
              }}
              disabled={pending}
            >
              <KeyRound className="h-4 w-4" />
              {t("regenerateButton")}
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                setDisableToken("");
                setDisableError(null);
                setDisableOpen(true);
              }}
              disabled={pending}
            >
              <ShieldOff className="h-4 w-4" />
              {t("disableButton")}
            </Button>
          </>
        ) : null}
      </PageHeader>

      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          label={t("statusLabel")}
          value={enabled ? t("statusEnabled") : t("statusDisabled")}
          tone={enabled ? "teal" : "default"}
        />
        <StatTile label={t("enabledAtLabel")} value={formattedEnabledAt} />
        <StatTile
          label={t("remainingCodesLabel")}
          value={enabled ? t("remainingCodesValue", { count: remainingCodes }) : "—"}
          hint={enabled ? t("remainingCodesHint") : undefined}
          tone={enabled && remainingCodes <= 2 ? "amber" : "default"}
        />
      </div>

      {!enabled && !setup ? (
        <Panel title={t("notEnabledTitle")}>
          <p className="text-sm text-stone-600">{t("notEnabledHint")}</p>
        </Panel>
      ) : null}

      {setup ? (
        <Panel title={t("setupTitle")}>
          <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-start">
            <div className="flex flex-col items-center gap-3">
              <div className="rounded-xl border border-stone-200 bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={setup.qrDataUri}
                  alt={t("setupQrAlt")}
                  width={220}
                  height={220}
                  className="h-56 w-56"
                />
              </div>
            </div>
            <div className="space-y-4">
              <p className="text-sm text-stone-700">{t("setupStep1")}</p>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="text-xs font-medium text-stone-500">{t("setupManualLabel")}</p>
                <code
                  data-testid="mfa-manual-secret"
                  className="mt-1 block break-all font-mono text-base font-semibold tracking-wider text-ink"
                >
                  {setup.formattedSecret}
                </code>
              </div>
              <form onSubmit={handleConfirmEnrollment} className="space-y-3">
                <p className="text-sm text-stone-700">{t("setupStep2")}</p>
                <Field label={t("totpCodeLabel")} className="max-w-xs">
                  <Input
                    name="token"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder={t("totpCodePlaceholder")}
                    value={confirmToken}
                    onChange={(e) => setConfirmToken(e.target.value)}
                    required
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={pending}>
                    {pending ? t("confirming") : t("confirmEnableButton")}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleCancelEnrollment} disabled={pending}>
                    {t("cancel")}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </Panel>
      ) : null}

      {oneTimeCodes ? (
        <Panel
          title={t("recoveryTitle")}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleDownloadCodes}>
                <Download className="h-4 w-4" />
                {t("downloadTxt")}
              </Button>
              <Button type="button" size="sm" onClick={() => setOneTimeCodes(null)}>
                {t("doneSaved")}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <Notice tone="warn">{t("recoveryWarning")}</Notice>
            <ul
              data-testid="mfa-recovery-codes"
              className="grid grid-cols-2 gap-2 sm:grid-cols-5"
            >
              {oneTimeCodes.map((code) => (
                <li
                  key={code}
                  className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-center font-mono text-sm font-semibold tracking-wider text-ink"
                >
                  {code}
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      ) : null}

      <Dialog
        open={regenOpen}
        onClose={() => setRegenOpen(false)}
        title={t("regenerateDialogTitle")}
        description={t("regenerateDialogDesc")}
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setRegenOpen(false)} disabled={pending}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="mfa-regen-form" disabled={pending}>
              {t("regenerateConfirm")}
            </Button>
          </>
        }
      >
        <form id="mfa-regen-form" onSubmit={handleRegenerate} className="space-y-3">
          <Field label={t("totpCodeLabel")}>
            <Input
              name="regenToken"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder={t("totpCodePlaceholder")}
              value={regenToken}
              onChange={(e) => setRegenToken(e.target.value)}
              required
              autoFocus
            />
          </Field>
          {regenError ? <Notice>{regenError}</Notice> : null}
        </form>
      </Dialog>

      <Dialog
        open={disableOpen}
        onClose={() => setDisableOpen(false)}
        title={t("disableDialogTitle")}
        description={t("disableDialogDesc")}
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setDisableOpen(false)} disabled={pending}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="mfa-disable-form" variant="danger" disabled={pending}>
              {t("disableConfirm")}
            </Button>
          </>
        }
      >
        <form id="mfa-disable-form" onSubmit={handleDisable} className="space-y-3">
          <Field label={t("disableTokenLabel")}>
            <Input
              name="disableToken"
              autoComplete="one-time-code"
              maxLength={16}
              value={disableToken}
              onChange={(e) => setDisableToken(e.target.value)}
              required
              autoFocus
            />
          </Field>
          {disableError ? <Notice>{disableError}</Notice> : null}
        </form>
      </Dialog>
    </div>
  );
}
