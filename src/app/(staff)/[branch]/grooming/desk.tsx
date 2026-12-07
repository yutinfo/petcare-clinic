"use client";

import { Scissors } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OwnerPetPicker } from "@/components/staff/owner-pet-picker";
import { GROOMING_STATUS } from "@/components/staff/labels";
import { EmptyState, Field, Notice, PageHeader, StatusBadge } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { Dialog, useConfirm } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { startGroomAction, setGroomStatusAction } from "./actions";

type Row = {
  id: string;
  code: string;
  status: string;
  petName: string;
  speciesNameTh: string;
  ownerName: string;
  groomerName: string;
  styleNote: string | null;
};

const NEXT: Record<string, { label: string; status: "IN_PROGRESS" | "DRYING" | "READY_FOR_PICKUP" | "COMPLETED" }> = {
  SCHEDULED: { label: "เริ่มทำ", status: "IN_PROGRESS" },
  CHECKED_IN: { label: "เริ่มทำ", status: "IN_PROGRESS" },
  IN_PROGRESS: { label: "เป่าแห้งแล้ว", status: "DRYING" },
  DRYING: { label: "รอเจ้าของมารับ", status: "READY_FOR_PICKUP" },
  READY_FOR_PICKUP: { label: "ส่งมอบ (คิดเงิน)", status: "COMPLETED" },
};

const COLS: { key: string; title: string; also: string[] }[] = [
  { key: "SCHEDULED", title: "รอเริ่ม", also: ["CHECKED_IN"] },
  { key: "IN_PROGRESS", title: "กำลังทำ", also: [] },
  { key: "DRYING", title: "เป่าแห้ง", also: [] },
  { key: "READY_FOR_PICKUP", title: "รอรับ", also: [] },
];

export function GroomingDesk({ branch, rows }: { branch: string; rows: Row[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [dialogMsg, setDialogMsg] = useState<string | null>(null);
  const [petId, setPetId] = useState<string | null>(null);
  const [petLabel, setPetLabel] = useState("");
  const [style, setStyle] = useState("");

  function openNewDialog() {
    setDialogMsg(null);
    setPetId(null);
    setPetLabel("");
    setStyle("");
    setOpen(true);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="อาบน้ำตัดขน"
        title="คิวช่างวันนี้"
        description="เลื่อนสถานะทีละขั้นจนส่งมอบ — ค่าบริการเข้าบิลอัตโนมัติ"
      >
        <Button type="button" variant="coral" onClick={openNewDialog}>
          <Scissors className="h-4 w-4" />
          เปิดคิวใหม่
        </Button>
      </PageHeader>

      {msg ? <Notice>{msg}</Notice> : null}

      {rows.length === 0 ? (
        <EmptyState title="ยังไม่มีคิววันนี้" hint="กดปุ่มเปิดคิวใหม่ด้านบน แล้วสถานะจะเรียงในคอลัมน์นี้" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {COLS.map((col) => {
            const items = rows.filter((r) => r.status === col.key || col.also.includes(r.status));
            return (
              <section key={col.key} className="space-y-2">
                <h2 className="flex items-center justify-between text-sm font-semibold text-ink">
                  <span>{col.title}</span>
                  <span className="tabular-nums text-xs font-medium text-stone-500">{items.length}</span>
                </h2>
                {items.length === 0 ? <p className="text-sm text-stone-500">ว่าง</p> : null}
                {items.map((j) => (
                  <article key={j.id} className="clinic-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-stone-500">
                        {j.code} · {j.groomerName}
                      </p>
                      <StatusBadge value={j.status} map={GROOMING_STATUS} />
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-ink">
                      {j.petName} <span className="font-normal text-stone-500">{j.speciesNameTh}</span>
                    </h3>
                    <p className="text-xs text-stone-500">{j.ownerName}</p>
                    {j.styleNote ? (
                      <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-ink">{j.styleNote}</p>
                    ) : null}
                    {NEXT[j.status] ? (
                      <Button
                        className="mt-2.5 w-full"
                        size="sm"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            const next = NEXT[j.status]!;
                            if (next.status === "COMPLETED") {
                              const ok = await confirm({
                                title: `ส่งมอบ ${j.petName}?`,
                                body: "ยืนยันส่งมอบและบันทึกค่าบริการอาบน้ำตัดขนเข้าบิล",
                                confirmLabel: "ส่งมอบ (คิดเงิน)",
                              });
                              if (!ok) return;
                            }
                            const res = await setGroomStatusAction(branch, j.id, next.status);
                            if (res && !res.ok) setMsg(res.message);
                            else {
                              setMsg(null);
                              router.refresh();
                            }
                          })
                        }
                      >
                        {NEXT[j.status]!.label}
                      </Button>
                    ) : null}
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="เปิดคิวใหม่" size="md">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!petId) {
              setDialogMsg("เลือกสัตว์ก่อนเปิดคิว");
              return;
            }
            start(async () => {
              const res = await startGroomAction(branch, petId, style);
              if (!res.ok) setDialogMsg(res.message);
              else {
                setDialogMsg(null);
                setPetId(null);
                setPetLabel("");
                setStyle("");
                setOpen(false);
                router.refresh();
              }
            });
          }}
        >
          {dialogMsg ? <Notice>{dialogMsg}</Notice> : null}
          <OwnerPetPicker
            branch={branch}
            mode="pet"
            placeholder="ชื่อสัตว์หรือเบอร์เจ้าของ"
            selectedLabel={petLabel || undefined}
            onPickPet={(owner, pet) => {
              setPetId(pet.id);
              setPetLabel(`${pet.name} · ${owner.displayName}`);
            }}
          />
          <Field label="สไตล์ตัด / เบอร์ปัตตาเลี่ยน">
            <Input value={style} onChange={(e) => setStyle(e.target.value)} placeholder="เช่น เบอร์ 4 หลังสั้น" />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={pending || !petId}>
              เปิดคิว
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
