"use client";

import Link from "next/link";
import { UserPlus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { WaitMinutes } from "@/components/staff/live";
import { AlertChip, EmptyState, Field, Notice, PageHeader, Panel, Toolbar } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { OwnerSearchHit, PetSearchHit, SpeciesOption } from "@/modules/crm";
import { checkInAction, createCustomerAction, searchAction } from "../actions";

type Waiting = {
  id: string;
  number: string;
  status: string;
  arrivedAt: string;
  chiefComplaint: string | null;
  petName: string;
  petCode: string;
  speciesNameTh: string;
  ownerName: string;
  alerts: { type: string; severity: string; label: string }[];
};

export function ReceptionDesk({
  branch,
  species,
  initialWaiting,
  initialQuery,
}: {
  branch: string;
  species: SpeciesOption[];
  initialWaiting: Waiting[];
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [hits, setHits] = useState<OwnerSearchHit[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [selected, setSelected] = useState<{ owner: OwnerSearchHit; pet: PetSearchHit } | null>(null);
  const t = useTranslations("reception");
  const [pending, start] = useTransition();
  const searchBox = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchBox.current?.focus();
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      return;
    }
    const timer = setTimeout(() => {
      start(async () => {
        const res = await searchAction(branch, query);
        if (!res.ok) setMessage(res.message);
        else {
          setHits(res.hits);
          setMessage(res.hits.length === 0 ? "ไม่พบลูกค้า — กดสร้างลูกค้าใหม่ด้านบนได้เลย" : null);
        }
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [branch, query]);

  const visibleHits = query.trim().length < 2 ? [] : hits;

  return (
    <div className="space-y-4">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")}>
        {!selected ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDialogError(null);
              setCreating(true);
            }}
          >
            <UserPlus className="h-4 w-4" />
            {t("createCustomer")}
          </Button>
        ) : null}
      </PageHeader>

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0 space-y-3">
          {selected ? (
            <>
              {message ? <Notice>{message}</Notice> : null}
              <CheckInPanel
                branch={branch}
                selected={selected}
                pending={pending}
                start={start}
                onError={setMessage}
                onCancel={() => {
                  setMessage(null);
                  setSelected(null);
                }}
              />
            </>
          ) : (
            <>
              <Toolbar>
                <Input
                  ref={searchBox}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  aria-label={t("searchLabel")}
                  className="flex-1"
                />
              </Toolbar>
              {message ? <Notice tone={visibleHits.length === 0 ? "warn" : "error"}>{message}</Notice> : null}

              {query.trim().length < 2 ? (
                <EmptyState title={t("startTitle")} hint={t("startHint")} />
              ) : null}

              {visibleHits.length > 0 ? (
                <div className="space-y-2">
                  {visibleHits.map((owner) => (
                    <article key={owner.id} className="clinic-card p-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-sm font-semibold">
                          <Link href={`/${branch}/clients/${owner.id}`} className="hover:underline">
                            {owner.displayName}
                          </Link>{" "}
                          <span className="font-normal text-stone-400">{owner.code}</span>
                        </h2>
                        <p className="text-sm text-stone-500">{owner.phone ?? t("noPhone")}</p>
                      </div>
                      {owner.pets.length === 0 ? (
                        <p className="mt-2 text-sm text-stone-500">{t("noPets")}</p>
                      ) : (
                        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                          {owner.pets.map((pet) => (
                            <li key={pet.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelected({ owner, pet });
                                  setCreating(false);
                                  setMessage(null);
                                }}
                                className="flex w-full flex-col items-start rounded-lg border border-stone-200 px-3 py-2 text-left text-sm hover:border-coral hover:bg-orange-50"
                              >
                                <span className="font-medium">
                                  {pet.name}{" "}
                                  <span className="font-normal text-stone-400">{pet.speciesNameTh}</span>
                                </span>
                                <span className="text-xs text-stone-500">{pet.code}</span>
                                {pet.alerts.length > 0 ? (
                                  <span className="mt-0.5 text-xs font-medium text-rose-700">
                                    {pet.alerts.map((a) => a.label).join(" · ")}
                                  </span>
                                ) : null}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </section>

        <aside className="min-w-0">
          <Panel title={`${t("queueTitle")} · ${initialWaiting.length}`} flush>
            {initialWaiting.length === 0 ? (
              <p className="px-4 py-3 text-sm text-stone-500">{t("emptyQueue")}</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {initialWaiting.map((enc) => (
                  <li key={enc.id}>
                    <Link
                      href={`/${branch}/encounters/${enc.id}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-stone-50"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-medium text-ink">{enc.petName}</span>
                        <span className="text-stone-500"> · {enc.ownerName}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-stone-500">
                        <WaitMinutes iso={enc.arrivedAt} prefix="" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>

      <Dialog
        open={creating}
        onClose={() => setCreating(false)}
        title={t("newCustomer")}
        description={t("newCustomerHint")}
        size="lg"
      >
        {dialogError ? (
          <div className="mb-3">
            <Notice>{dialogError}</Notice>
          </div>
        ) : null}
        <NewCustomerForm
          branch={branch}
          species={species}
          pending={pending}
          onCreated={(owner, pet) => {
            setSelected({ owner, pet });
            setCreating(false);
            setDialogError(null);
            setMessage(null);
            setQuery(owner.phone ?? pet.name);
          }}
          onError={setDialogError}
          start={start}
        />
      </Dialog>
    </div>
  );
}

function NewCustomerForm({
  branch,
  species,
  pending,
  onCreated,
  onError,
  start,
}: {
  branch: string;
  species: SpeciesOption[];
  pending: boolean;
  onCreated: (owner: OwnerSearchHit, pet: PetSearchHit) => void;
  onError: (msg: string) => void;
  start: (fn: () => Promise<void>) => void;
}) {
  const t = useTranslations("reception");
  const defaultSpecies = species[0]?.id ?? "";
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const res = await createCustomerAction(branch, {
            ownerFirstName: String(data.get("ownerFirstName") ?? ""),
            phone: String(data.get("phone") ?? ""),
            petName: String(data.get("petName") ?? ""),
            speciesId: String(data.get("speciesId") ?? ""),
          });
          if (!res.ok) onError(res.message);
          else {
            onCreated(
              {
                id: res.created.owner.id,
                code: res.created.owner.code,
                displayName: res.created.owner.displayName,
                phone: res.created.owner.phone,
                pets: [res.created.pet],
              },
              res.created.pet,
            );
          }
        });
      }}
    >
      <Field label={t("ownerName")}>
        <Input name="ownerFirstName" required autoComplete="name" />
      </Field>
      <Field label={t("phone")}>
        <Input name="phone" inputMode="tel" required autoComplete="tel" />
      </Field>
      <Field label={t("petName")}>
        <Input name="petName" required />
      </Field>
      <Field label={t("species")}>
        <Select name="speciesId" defaultValue={defaultSpecies}>
          {species.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nameTh}
            </option>
          ))}
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? t("saving") : t("saveAndWeigh")}
        </Button>
      </div>
    </form>
  );
}

function CheckInPanel({
  branch,
  selected,
  pending,
  start,
  onError,
  onCancel,
}: {
  branch: string;
  selected: { owner: OwnerSearchHit; pet: PetSearchHit };
  pending: boolean;
  start: (fn: () => Promise<void>) => void;
  onError: (msg: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("reception");
  const types = useTranslations("enum.EncounterType");
  const highAlerts = useMemo(
    () => selected.pet.alerts.filter((a) => a.severity === "HIGH" || a.type === "ALLERGY"),
    [selected.pet.alerts],
  );

  return (
    <form
      className="clinic-card space-y-3 border-2 border-coral p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const res = await checkInAction(branch, {
            petId: selected.pet.id,
            weightKg: String(data.get("weightKg") ?? ""),
            chiefComplaint: String(data.get("chiefComplaint") ?? ""),
            type: String(data.get("type") ?? "OPD") as "OPD" | "EMERGENCY" | "VACCINE" | "RECHECK",
          });
          if (res && !res.ok) onError(res.message);
        });
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-stone-500">{t("selected")}</p>
          <h2 className="text-base font-semibold">
            {selected.pet.name} · {selected.owner.displayName}
          </h2>
          <p className="text-sm text-stone-500">
            {selected.pet.speciesNameTh} · {selected.pet.code}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          {t("changePet")}
        </Button>
      </div>
      <AlertChip labels={highAlerts.map((a) => a.label)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("weight")} hint={t("weightHint")}>
          <Input
            name="weightKg"
            inputMode="decimal"
            required
            defaultValue={selected.pet.currentWeightKg ?? ""}
            placeholder={t("weightPlaceholder")}
            autoFocus
          />
        </Field>
        <Field label={t("caseType")}>
          <Select name="type" defaultValue="OPD">
            {(["OPD", "VACCINE", "RECHECK", "EMERGENCY"] as const).map((k) => (
              <option key={k} value={k}>
                {types(k)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t("complaint")}>
        <Input name="chiefComplaint" placeholder={t("complaintPlaceholder")} />
      </Field>
      <Button type="submit" className="w-full" variant="coral" disabled={pending}>
        {pending ? t("opening") : t("openCase")}
      </Button>
    </form>
  );
}
