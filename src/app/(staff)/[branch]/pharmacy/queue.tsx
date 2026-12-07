"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RX_STATUS } from "@/components/staff/labels";
import { AlertChip, EmptyState, Field, Notice, Panel, StatusBadge, TableShell } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { listPendingPrescriptions, listWitnessCandidates } from "@/modules/pharmacy";
import { dispenseAction } from "./actions";

type Row = Awaited<ReturnType<typeof listPendingPrescriptions>>[number];
type Witness = Awaited<ReturnType<typeof listWitnessCandidates>>[number];
type Lot = { lotNo: string; qty: string; expiryDate: string | null };

export function PharmacyQueue({
  branch,
  rows,
  witnesses,
}: {
  branch: string;
  rows: Row[];
  witnesses: Witness[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [label, setLabel] = useState<(Row & { lots?: Lot[] }) | null>(null);
  const [witnessFor, setWitnessFor] = useState<Row | null>(null);
  const [witnessMsg, setWitnessMsg] = useState<string | null>(null);

  function dispense(rx: Row, witness?: { membershipId: string; password: string }) {
    start(async () => {
      const res = await dispenseAction(branch, rx.id, witness);
      if (!res.ok) {
        if (witness) setWitnessMsg(res.message);
        else setMsg(res.message);
        return;
      }
      setMsg(null);
      setWitnessMsg(null);
      setWitnessFor(null);
      setLabel({ ...rx, lots: res.lots });
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {msg ? (
        <div className="no-print">
          <Notice>{msg}</Notice>
        </div>
      ) : null}
      {rows.length === 0 && !label ? (
        <EmptyState title="ไม่มีใบสั่งรอจ่าย" hint="เมื่อหมอสั่งยาจากห้องตรวจ คิวจะมาโชว์ที่นี่" />
      ) : rows.length > 0 ? (
        <Panel title={`คิวรอจ่าย · ${rows.length}`} className="no-print" flush>
          <TableShell>
            <table className="data-table">
              <thead>
                <tr>
                  <th>สัตว์ / เจ้าของ</th>
                  <th>ยา</th>
                  <th>ขนาด / วิธีใช้</th>
                  <th>สถานะ</th>
                  <th className="num">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((rx) => (
                  <tr key={rx.id}>
                    <td>
                      <p className="font-medium text-ink">
                        {rx.petName}{" "}
                        <span className="font-normal text-stone-500">{rx.speciesNameTh}</span>
                      </p>
                      <p className="text-xs text-stone-500">
                        {rx.ownerName} · {rx.encounterNumber}
                      </p>
                      {rx.alerts.length > 0 ? (
                        <div className="mt-1">
                          <AlertChip labels={rx.alerts.map((a) => a.label)} />
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <p className="font-medium text-teal">
                        {rx.productName}
                        {rx.isControlled ? (
                          <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-xs font-medium text-rose-800">
                            ยาควบคุม
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-stone-500">
                        ต้องจ่ายอีก {rx.remainingQty} จาก {rx.totalQtyBase} {rx.doseUnit}
                      </p>
                    </td>
                    <td className="text-stone-700">{rx.instructionTh}</td>
                    <td>
                      <StatusBadge value={rx.status} map={RX_STATUS} />
                    </td>
                    <td className="num">
                      <Button
                        size="sm"
                        disabled={pending}
                        onClick={() => {
                          if (rx.isControlled) {
                            setWitnessMsg(null);
                            setWitnessFor(rx);
                          } else dispense(rx);
                        }}
                      >
                        {rx.isControlled ? "จ่ายยาควบคุม (มีพยาน)" : "จ่ายยา (หมดอายุก่อน)"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </Panel>
      ) : null}
      <Dialog
        open={witnessFor !== null}
        onClose={() => setWitnessFor(null)}
        title="พยานร่วมจ่ายยาควบคุม"
        description={
          witnessFor
            ? `${witnessFor.productName} × ${witnessFor.remainingQty} ${witnessFor.doseUnit} ให้ ${witnessFor.petName} — พยานต้องเป็นเจ้าหน้าที่อีกคน และกรอกรหัสผ่านของตัวเอง`
            : undefined
        }
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setWitnessFor(null)}>
              ยกเลิก
            </Button>
            <Button type="submit" form="controlled-witness-form" disabled={pending || witnesses.length === 0}>
              {pending ? "กำลังจ่ายยา…" : "ยืนยันและจ่ายยา"}
            </Button>
          </>
        }
      >
        {witnesses.length === 0 ? (
          <Notice tone="error">ไม่มีเจ้าหน้าที่คนอื่นในสาขานี้ที่เป็นพยานได้</Notice>
        ) : (
          <form
            id="controlled-witness-form"
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!witnessFor) return;
              const form = e.currentTarget;
              const data = new FormData(form);
              const witness = {
                membershipId: String(data.get("witnessId") ?? ""),
                password: String(data.get("witnessPassword") ?? ""),
              };
              const passwordInput = form.elements.namedItem("witnessPassword");
              if (passwordInput instanceof HTMLInputElement) passwordInput.value = "";
              dispense(witnessFor, witness);
            }}
          >
            {witnessMsg ? <Notice tone="error">{witnessMsg}</Notice> : null}
            <Field label="พยาน">
              <Select name="witnessId" required defaultValue="">
                <option value="" disabled>
                  เลือกเจ้าหน้าที่
                </option>
                {witnesses.map((w) => (
                  <option key={w.membershipId} value={w.membershipId}>
                    {w.name}
                    {w.jobTitle ? ` · ${w.jobTitle}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="รหัสผ่านของพยาน" hint="พยานพิมพ์เอง ระบบไม่เก็บรหัสนี้">
              <Input name="witnessPassword" type="password" autoComplete="off" required />
            </Field>
          </form>
        )}
      </Dialog>
      {label ? (
        <div className="clinic-card print-sheet max-w-md p-6 text-sm">
          <p className="text-center text-xs text-teal">ฉลากยา · 50×30 mm</p>
          <h3 className="mt-2 text-center font-semibold">คลินิกรักสัตว์ สาขาสุขุมวิท</h3>
          <p className="mt-3">
            ชื่อสัตว์: {label.petName} ({label.speciesNameTh})
          </p>
          <p>เจ้าของ: {label.ownerName}</p>
          <hr className="my-3 border-stone-200" />
          <p className="font-medium">{label.productName}</p>
          <p>{label.instructionTh}</p>
          {label.lots?.map((l) => (
            <p key={l.lotNo} className="text-xs text-stone-500">
              ล็อต {l.lotNo} × {l.qty}
              {l.expiryDate ? ` · หมดอายุ ${l.expiryDate}` : ""}
            </p>
          ))}
          <p className="mt-3 text-xs text-rose-700">กินยาให้ครบแม้อาการดีขึ้นแล้ว</p>
          <Button type="button" variant="outline" className="no-print mt-4 w-full" onClick={() => window.print()}>
            พิมพ์ฉลาก
          </Button>
        </div>
      ) : null}
    </div>
  );
}
