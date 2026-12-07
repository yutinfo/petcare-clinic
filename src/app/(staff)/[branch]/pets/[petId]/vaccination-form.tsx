"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Field, Notice } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { recordVaccinationAction } from "./vaccination-actions";

export function VaccinationForm({ branch, petId, products, defaultDueDate }: {
  branch: string;
  petId: string;
  products: { id: string; name: string; defaultPriceSatang: number }[];
  defaultDueDate: string;
}) {
  const t = useTranslations("vaccines");
  const format = useFormatter();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const requestId = useRef<string | null>(null);

  function close() {
    setOpen(false);
    setError(null);
    setProductId("");
    requestId.current = null;
  }

  return (
    <>
      <Button type="button" size="sm" variant="subtle" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        {t("record")}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t("record")}
        footer={
          <>
            <Button type="button" variant="outline" onClick={close}>
              ยกเลิก
            </Button>
            <Button type="submit" form="vaccination-form" disabled={pending}>
              {pending ? t("saving") : t("save")}
            </Button>
          </>
        }
      >
        <form
          id="vaccination-form"
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            data.set("vaccineType", String(data.get("vaccineType") ?? "").trim());
            requestId.current ??= crypto.randomUUID();
            data.set("requestId", requestId.current);
            start(async () => {
              const saved = await recordVaccinationAction(branch, petId, data);
              if (saved.ok) {
                close();
                router.refresh();
              } else {
                setError(saved.message);
              }
            });
          }}
        >
          <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
            <Field label={t("stockProduct")} className="sm:col-span-2">
              <Select name="productId" value={productId} onChange={(event) => setProductId(event.target.value)}>
                <option value="">{t("customVaccine")}</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} · {format.number(product.defaultPriceSatang / 100, { style: "currency", currency: "THB" })}
                  </option>
                ))}
              </Select>
            </Field>
            {!productId ? (
              <Field label={t("vaccineName")} className="sm:col-span-2">
                <Input name="vaccineName" required maxLength={200} />
              </Field>
            ) : null}
            <Field label={t("nextDueDate")}>
              <Input name="nextDueAt" type="date" defaultValue={defaultDueDate} />
            </Field>
            <Field label={t("vaccineTypeOptional")}>
              <Input name="vaccineType" maxLength={80} />
            </Field>
          </fieldset>
          <div aria-live="polite">{error ? <Notice>{error}</Notice> : null}</div>
        </form>
      </Dialog>
    </>
  );
}
