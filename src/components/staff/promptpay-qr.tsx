"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { renderSVG } from "uqr";
import { formatSatang } from "@/lib/i18n/format";
import { resolveLocale } from "@/lib/i18n/locale";
import { parsePromptPayId, promptPayPayload, type PromptPayTarget } from "@/lib/promptpay";

function maskPromptPayId(target: PromptPayTarget): string {
  const v = target.value;
  if (target.kind === "MOBILE") return `${v.slice(0, 3)}-xxx-${v.slice(6)}`;
  if (target.kind === "TAX_ID") return `${v.slice(0, 3)}-xxxxxx-${v.slice(9)}`;
  return `${v.slice(0, 3)}-xxxxxxxx-${v.slice(11)}`;
}

export function PromptPayQr({
  promptPayId,
  amountSatang,
}: {
  promptPayId: string;
  amountSatang: number;
}) {
  const t = useTranslations("promptpay");
  const locale = resolveLocale(useLocale());

  const qr = useMemo(() => {
    const target = parsePromptPayId(promptPayId);
    if (!target || !Number.isSafeInteger(amountSatang) || amountSatang <= 0) return null;
    const payload = promptPayPayload(target, amountSatang);
    const svg = renderSVG(payload, { ecc: "M", border: 2 });
    return {
      masked: maskPromptPayId(target),
      src: "data:image/svg+xml;utf8," + encodeURIComponent(svg),
    };
  }, [promptPayId, amountSatang]);

  if (!qr) return null;

  const amount = formatSatang(amountSatang, locale);

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-cream/60 p-4 text-center">
      <p className="text-sm font-semibold text-ink">{t("title")}</p>
      <div className="mx-auto inline-block rounded-xl border border-stone-200 bg-white p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qr.src}
          alt={t("qrAlt", { amount })}
          width={240}
          height={240}
          className="h-60 w-60"
        />
      </div>
      <p className="text-2xl font-semibold tabular-nums text-teal">{t("amountBaht", { amount })}</p>
      <p className="font-mono text-sm text-stone-600">{t("accountLabel", { masked: qr.masked })}</p>
      <p className="text-sm text-stone-600">{t("instruction")}</p>
    </div>
  );
}
