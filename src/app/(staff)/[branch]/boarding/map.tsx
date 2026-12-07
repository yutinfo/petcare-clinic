"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { OwnerPetPicker } from "@/components/staff/owner-pet-picker";
import { CARE_LOG, KENNEL_SIZE, labelOf } from "@/components/staff/labels";
import { DateTimeField } from "@/components/staff/live";
import { EmptyState, Notice } from "@/components/staff/ui";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatThaiDateTime } from "@/modules/shared/date";
import { billNightsAction, boardCheckInAction, boardCheckOutAction, careLogAction } from "./actions";

type Kennel = {
  id: string;
  code: string;
  name: string;
  size: string | null;
  zone: string | null;
  colorHex: string | null;
  stay: {
    id: string;
    code: string;
    status: string;
    petName: string;
    speciesNameTh: string;
    ownerName: string;
    expectedOutAt: string;
  } | null;
};

const CARE = ["FEED", "WATER", "WALK", "OBSERVATION"] as const;

export function KennelMap({ branch, kennels, canWaiveVaccine }: {
  branch: string;
  kennels: Kennel[];
  canWaiveVaccine: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("vaccines");
  const [pending, start] = useTransition();
  const confirm = useConfirm();
  const [selected, setSelected] = useState<string | null>(null);
  const [petId, setPetId] = useState<string | null>(null);
  const [petLabel, setPetLabel] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const kennel = kennels.find((k) => k.id === selected);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
      {kennels.length === 0 ? (
        <EmptyState title="ยังไม่มีกรงในสาขานี้" hint="ตั้งค่ากรงในข้อมูลสาขาก่อนรับฝาก" />
      ) : (
        <div className="space-y-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
          <li>ว่าง — ไม่มีสัตว์เข้าพัก</li>
          <li>มีชื่อสัตว์ — กำลังเข้าพัก</li>
          <li>แถบสีด้านบน — สีกรงที่ตั้งไว้ ไม่ใช่สถานะ</li>
        </ul>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
          {kennels.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => {
                setSelected(k.id);
                setMsg(null);
                setOk(null);
                setPetId(null);
                setPetLabel("");
              }}
              className={cn(
                "clinic-card p-3 text-left",
                k.stay ? "bg-sky-50/70" : "",
                selected === k.id ? "ring-2 ring-sky-400" : "",
              )}
              style={{ borderTop: `4px solid ${k.colorHex ?? "#14b8a6"}` }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate font-semibold">{k.name}</p>
                <p className="shrink-0 text-xs text-stone-400">{labelOf(KENNEL_SIZE, k.size)}</p>
              </div>
              {k.zone ? <p className="truncate text-xs text-stone-500">{k.zone}</p> : null}
              {k.stay ? (
                <p className="mt-1.5 truncate text-sm">
                  <span className="font-medium">{k.stay.petName}</span>{" "}
                  <span className="text-stone-500">{k.stay.ownerName}</span>
                </p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  ว่าง
                </p>
              )}
            </button>
          ))}
        </div>
        </div>
      )}
      <aside className="clinic-card space-y-3 self-start p-4 lg:sticky lg:top-16">
        {msg ? <Notice>{msg}</Notice> : null}
        {ok ? <Notice tone="ok">{ok}</Notice> : null}
        {!kennel ? <p className="text-sm text-stone-500">เลือกกรงทางซ้ายเพื่อรับฝาก หรือดูแลสัตว์ที่อยู่</p> : null}
        {kennel && !kennel.stay ? (
          <form
            key={kennel.id}
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!petId) {
                setMsg("เลือกสัตว์ก่อน");
                return;
              }
              const data = new FormData(e.currentTarget);
              start(async () => {
                const res = await boardCheckInAction(branch, {
                  petId,
                  kennelResourceId: kennel.id,
                  expectedOutAt: String(data.get("expectedOutAt")),
                  waiveVaccineReason: canWaiveVaccine ? String(data.get("waiveVaccineReason") ?? "") : undefined,
                });
                if (!res.ok) setMsg(res.message);
                else {
                  setOk("รับฝากแล้ว");
                  router.refresh();
                }
              });
            }}
          >
            <h2 className="font-semibold">เช็คอิน {kennel.name}</h2>
            <OwnerPetPicker
              branch={branch}
              mode="pet"
              placeholder="ค้นชื่อสัตว์หรือเบอร์เจ้าของ"
              selectedLabel={petLabel || undefined}
              onPickPet={(owner, pet) => {
                setPetId(pet.id);
                setPetLabel(`${pet.name} · ${owner.displayName}`);
              }}
            />
            <DateTimeField name="expectedOutAt" label="กำหนดรับกลับ" defaultTo="tomorrow-evening" />
            {canWaiveVaccine ? (
              <label className="grid gap-1 text-sm font-medium">
                {t("waiveReason")}
                <Input name="waiveVaccineReason" maxLength={1000} />
                <span className="font-normal text-stone-600">{t("waiveHint")}</span>
              </label>
            ) : null}
            <Button type="submit" disabled={pending || !petId} className="w-full">
              รับฝาก
            </Button>
          </form>
        ) : null}
        {kennel?.stay ? (
          <div className="space-y-3">
            <div>
              <p className="text-xs text-stone-400">{kennel.stay.code}</p>
              <h2 className="font-semibold">{kennel.stay.petName}</h2>
              <p className="text-sm text-stone-500">{kennel.stay.ownerName}</p>
              <p className="text-xs text-stone-400">
                กำหนดรับ {formatThaiDateTime(new Date(kennel.stay.expectedOutAt))}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {CARE.map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const res = await careLogAction(branch, kennel.stay!.id, t);
                      if (!res.ok) setMsg(res.message);
                      else {
                        setOk(`บันทึก${CARE_LOG[t]}แล้ว`);
                        router.refresh();
                      }
                    })
                  }
                >
                  {CARE_LOG[t]}
                </Button>
              ))}
            </div>
            <Button
              variant="outline"
              className="w-full"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await billNightsAction(branch, kennel.stay!.id);
                  if (!res.ok) setMsg(res.message);
                  else setOk(`คิดค่าห้อง ${res.billedDates.length} คืน (กดซ้ำยอดไม่เพิ่ม)`);
                })
              }
            >
              คิดค่าห้องวันนี้
            </Button>
            <Button
              variant="coral"
              className="w-full"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  if (
                    !(await confirm({
                      title: `เช็คเอาท์ ${kennel.stay!.petName}?`,
                      body: "ระบบจะคิดค่าห้องทุกคืนที่ยังไม่ได้คิด แล้วปล่อยกรงให้ว่าง",
                      confirmLabel: "เช็คเอาท์",
                    }))
                  )
                    return;
                  const res = await boardCheckOutAction(branch, kennel.stay!.id);
                  if (!res.ok) setMsg(res.message);
                  else {
                    setSelected(null);
                    router.refresh();
                  }
                })
              }
            >
              เช็คเอาท์ + คิดค่าห้อง
            </Button>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
