"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field, Notice, PageHeader, StatTile } from "@/components/staff/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, useConfirm } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatSatangTh } from "@/modules/shared/money";
import type { ShiftView } from "@/modules/billing";
import { closeShiftAction, openShiftAction } from "./actions";

export function ShiftDesk({
  branch,
  shift,
  canReport,
}: {
  branch: string;
  shift: ShiftView | null;
  canReport: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [lastVarianceSatang, setLastVarianceSatang] = useState<number | null>(null);

  return (
    <section className="space-y-4">
      <PageHeader
        eyebrow="การเงิน"
        title="กะเงินสด"
        description={shift ? undefined : "ต้องเปิดกะก่อนรับเงินสดที่หน้าร้านหรือห้องตรวจ"}
      >
        {canReport ? (
          <Link href={`/${branch}/billing/tax-report`} className={buttonVariants({ variant: "outline" })}>
            <FileText className="h-4 w-4" />
            รายงานภาษีขาย
          </Link>
        ) : null}
        {shift ? (
          <Button
            type="button"
            variant="coral"
            onClick={() => {
              setMsg(null);
              setDialogOpen(true);
            }}
          >
            ปิดกะ
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => {
              setMsg(null);
              setDialogOpen(true);
            }}
          >
            เปิดกะ
          </Button>
        )}
      </PageHeader>

      {ok ? <Notice tone="ok">{ok}</Notice> : null}

      {shift ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="เงินทอนตั้งต้น" value={`${formatSatangTh(shift.openingFloatSatang)} บาท`} />
          <StatTile
            label="เงินสดรับในกะนี้"
            value={`${formatSatangTh(shift.cashReceivedSatang)} บาท`}
            tone="teal"
          />
          <StatTile
            label="เงินสดที่ควรมี"
            value={`${formatSatangTh(shift.expectedCashSatang)} บาท`}
            tone="coral"
          />
          <StatTile label="ส่วนต่าง" value="—" hint="คำนวณเมื่อปิดกะ" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatTile label="สถานะกะ" value="ยังไม่เปิดกะ" tone="amber" hint="เปิดกะก่อนรับเงินสด" />
          <StatTile label="เงินทอนตั้งต้น" value="—" />
          <StatTile
            label="ส่วนต่างกะล่าสุด"
            value={lastVarianceSatang === null ? "—" : `${formatSatangTh(lastVarianceSatang)} บาท`}
            tone={
              lastVarianceSatang === null ? "default" : lastVarianceSatang === 0 ? "teal" : "rose"
            }
          />
        </div>
      )}

      {!shift ? (
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="เปิดกะเงินสด"
          description="ระบุเงินทอนตั้งต้นในลิ้นชักก่อนเริ่มรับเงินสด"
          size="sm"
        >
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              start(async () => {
                const res = await openShiftAction(branch, String(data.get("openingFloat") ?? "0"));
                if (!res.ok) setMsg(res.message);
                else {
                  setOk("เปิดกะแล้ว");
                  setLastVarianceSatang(null);
                  setDialogOpen(false);
                  router.refresh();
                }
              });
            }}
          >
            {msg ? <Notice>{msg}</Notice> : null}
            <Field label="เงินทอนตั้งต้น (บาท)">
              <Input name="openingFloat" defaultValue="0" inputMode="decimal" required />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "กำลังเปิดกะ…" : "เปิดกะ"}
              </Button>
            </div>
          </form>
        </Dialog>
      ) : (
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="ปิดกะเงินสด"
          description={`ยอดที่ควรมี ${formatSatangTh(shift.expectedCashSatang)} บาท`}
          size="sm"
        >
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const counted = String(data.get("counted") ?? "");
              const note = String(data.get("note") ?? "");
              start(async () => {
                if (
                  !(await confirm({
                    title: "ยืนยันปิดกะเงินสด?",
                    body: "ปิดกะนี้แล้วจะรับเงินสดต่อไม่ได้จนกว่าจะเปิดกะใหม่",
                    confirmLabel: "ยืนยันปิดกะ",
                    tone: "danger",
                  }))
                ) {
                  return;
                }
                const res = await closeShiftAction(branch, counted, note);
                if (!res.ok) setMsg(res.message);
                else {
                  setLastVarianceSatang(res.varianceSatang);
                  setOk(
                    res.varianceSatang === 0
                      ? "ปิดกะแล้ว ยอดตรง"
                      : `ปิดกะแล้ว ผลต่าง ${formatSatangTh(res.varianceSatang)} บาท`,
                  );
                  setDialogOpen(false);
                  router.refresh();
                }
              });
            }}
          >
            {msg ? <Notice>{msg}</Notice> : null}
            <Field label="นับเงินในลิ้นชักได้ (บาท)">
              <Input name="counted" inputMode="decimal" required />
            </Field>
            <Field label="หมายเหตุผลต่าง" hint="ถ้าไม่ตรงกับยอดที่ควรมี ต้องระบุเหตุผล และต้องมีสิทธิ์อนุมัติ">
              <Input name="note" />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" variant="coral" disabled={pending}>
                {pending ? "กำลังปิดกะ…" : "ปิดกะ"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
