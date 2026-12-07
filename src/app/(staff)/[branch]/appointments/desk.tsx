"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OwnerPetPicker } from "@/components/staff/owner-pet-picker";
import { BOOKING_STATUS, BOOKING_TYPE, labelOf } from "@/components/staff/labels";
import { DateTimeField } from "@/components/staff/live";
import { EmptyState, Field, Notice, PageHeader, Panel, StatusBadge, TableShell } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { Dialog, useConfirm } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatThaiDate, formatThaiDateTime } from "@/modules/shared/date";
import { cancelBookingAction, createBookingAction } from "./actions";

type Row = {
  id: string;
  code: string;
  type: string;
  status: string;
  startAt: string;
  ownerId: string;
  ownerName: string;
  ownerPhone?: string | null;
  petId: string | null;
  petName: string | null;
  speciesNameTh?: string | null;
  requestedNote: string | null;
};

function timeOf(iso: string) {
  return formatThaiDateTime(new Date(iso)).slice(-5);
}

export function AppointmentDesk({ branch, rows }: { branch: string; rows: Row[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [petId, setPetId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const dayGroups = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const row of rows) {
      const day = formatThaiDate(new Date(row.startAt));
      const list = map.get(day);
      if (list) list.push(row);
      else map.set(day, [row]);
    }
    return Array.from(map.entries());
  }, [rows]);

  function openNewDialog() {
    setMsg(null);
    setOwnerId(null);
    setPetId(null);
    setLabel("");
    setOpen(true);
  }

  function renderTable(items: Row[]) {
    return (
      <TableShell>
        <table className="data-table">
          <thead>
            <tr>
              <th>เวลา</th>
              <th>สัตว์</th>
              <th>เจ้าของ</th>
              <th className="hidden md:table-cell">บริการ / เหตุผล</th>
              <th>สถานะ</th>
              <th className="num">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id}>
                <td className="whitespace-nowrap font-medium tabular-nums text-ink">
                  {timeOf(b.startAt)}
                  <span className="ml-2 text-xs font-normal text-stone-400">{b.code}</span>
                </td>
                <td>
                  {b.petId && b.petName ? (
                    <Link href={`/${branch}/pets/${b.petId}`} className="font-medium text-ink hover:text-teal">
                      {b.petName}
                    </Link>
                  ) : (
                    <span>{b.petName ?? "—"}</span>
                  )}
                  {b.speciesNameTh ? <span className="ml-1 text-stone-500">{b.speciesNameTh}</span> : null}
                </td>
                <td>
                  <Link href={`/${branch}/clients/${b.ownerId}`} className="text-ink hover:text-teal hover:underline">
                    {b.ownerName}
                  </Link>
                  {b.ownerPhone ? <span className="ml-1.5 text-xs text-stone-500">{b.ownerPhone}</span> : null}
                </td>
                <td className="hidden max-w-xs md:table-cell">
                  <span className="font-medium text-ink">{labelOf(BOOKING_TYPE, b.type)}</span>
                  {b.requestedNote ? <span className="text-stone-500"> · {b.requestedNote}</span> : null}
                </td>
                <td>
                  <StatusBadge value={b.status} map={BOOKING_STATUS} />
                </td>
                <td className="num">
                  {b.status === "CONFIRMED" || b.status === "REQUESTED" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          const ok = await confirm({
                            title: `ยกเลิกนัด ${b.petName ?? b.ownerName}?`,
                            body: "สถานะนัดจะถูกเปลี่ยนเป็นยกเลิก",
                            confirmLabel: "ยกเลิกนัด",
                            tone: "danger",
                          });
                          if (!ok) return;
                          await cancelBookingAction(branch, b.id);
                          router.refresh();
                        })
                      }
                    >
                      ยกเลิก
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="นัดหมาย"
        title="ตารางวันนี้"
        description="คำขอจากพอร์ทัลจะขึ้นสถานะรออนุมัติ"
      >
        <Button type="button" variant="coral" onClick={openNewDialog}>
          <CalendarPlus className="h-4 w-4" />
          นัดใหม่
        </Button>
      </PageHeader>

      {rows.length === 0 ? (
        <EmptyState title="วันนี้ยังไม่มีนัด" hint="กดปุ่มนัดใหม่ด้านบน หรือรอคำขอจากพอร์ทัลเจ้าของสัตว์">
          <Button type="button" size="sm" variant="coral" onClick={openNewDialog}>
            นัดใหม่
          </Button>
        </EmptyState>
      ) : dayGroups.length === 1 ? (
        <Panel title={`นัดหมาย · ${rows.length}`} flush>
          {renderTable(rows)}
        </Panel>
      ) : (
        <div className="space-y-3">
          {dayGroups.map(([day, items]) => (
            <Panel key={day} title={`${day} · ${items.length}`} flush>
              {renderTable(items)}
            </Panel>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="จองนัดใหม่" size="md">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ownerId) {
              setMsg("เลือกลูกค้าก่อน");
              return;
            }
            const data = new FormData(e.currentTarget);
            start(async () => {
              const res = await createBookingAction(branch, {
                ownerId,
                petId: petId ?? undefined,
                type: String(data.get("type")) as "CONSULT" | "VACCINE" | "GROOMING" | "FOLLOW_UP",
                startAt: String(data.get("startAt")),
                note: String(data.get("note") || ""),
              });
              if (!res.ok) setMsg(res.message);
              else {
                setMsg(null);
                setOwnerId(null);
                setPetId(null);
                setLabel("");
                setOpen(false);
                router.refresh();
              }
            });
          }}
        >
          {msg ? <Notice>{msg}</Notice> : null}
          <OwnerPetPicker
            branch={branch}
            mode="pet"
            placeholder="ค้นลูกค้าหรือชื่อสัตว์"
            selectedLabel={label || undefined}
            onPickPet={(owner, pet) => {
              setOwnerId(owner.id);
              setPetId(pet.id);
              setLabel(`${owner.displayName} · ${pet.name}`);
            }}
            onPickOwner={(owner) => {
              setOwnerId(owner.id);
              if (!petId) setLabel(owner.displayName);
            }}
          />
          <Field label="ประเภท">
            <Select name="type" defaultValue="CONSULT">
              <option value="CONSULT">ตรวจรักษา</option>
              <option value="VACCINE">วัคซีน</option>
              <option value="GROOMING">อาบน้ำตัดขน</option>
              <option value="FOLLOW_UP">ติดตามผล</option>
            </Select>
          </Field>
          <DateTimeField name="startAt" label="วันและเวลา" defaultTo="soon" />
          <Field label="หมายเหตุ">
            <Input name="note" placeholder="เช่น มาตามนัดวัคซีนปีสอง" />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={pending || !ownerId}>
              บันทึกนัด
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
