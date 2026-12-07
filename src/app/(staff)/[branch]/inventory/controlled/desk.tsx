"use client";

import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { EmptyState, Notice, PageHeader, Panel, TableShell, Toolbar } from "@/components/staff/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { toCsvText } from "@/lib/csv";
import type { getControlledRegister } from "@/modules/inventory";

type Report = Awaited<ReturnType<typeof getControlledRegister>>;

function toCsv(report: Report): string {
  const header = [
    "ลำดับ",
    "วันเวลา",
    "ประเภทรายการ",
    "เอกสารอ้างอิง",
    "ล็อต",
    "วันหมดอายุ",
    "สัตว์ (เจ้าของ)",
    "ผู้สั่งใช้",
    "รับเข้า",
    "จ่ายออก",
    "คงเหลือ",
    "ผู้ทำรายการ",
    "พยาน",
    "หมายเหตุ",
  ];
  const rows = report.lines.map((l) => [
    String(l.lineNo),
    l.occurredAtTh,
    l.typeTh,
    l.ref,
    l.lotNo,
    l.expiryDate,
    l.petLabel,
    l.prescriber,
    l.inbound,
    l.outbound,
    l.balanceAfter,
    l.performedBy,
    l.witness,
    l.note,
  ]);
  const extra = [
    [],
    ["ยกมา", report.broughtForward, "รับเข้า", report.inbound, "จ่ายออก", report.outbound, "คงเหลือตามบัญชี", report.lastBalance],
  ];
  if (report.mismatch) {
    extra.push(["ยอดคำนวณได้", report.computedBalance, "ไม่ตรงกับคงเหลือแถวสุดท้าย", report.lastBalance]);
  }
  return toCsvText([header, ...rows, ...extra]);
}

export function ControlledRegisterDesk({
  branch,
  products,
  yearMonth,
  productId,
  report,
}: {
  branch: string;
  products: { id: string; code: string; name: string }[];
  yearMonth: string;
  productId: string;
  report: Report | null;
}) {
  const router = useRouter();

  function go(nextProduct: string, nextMonth: string) {
    const q = new URLSearchParams();
    if (nextProduct) q.set("productId", nextProduct);
    if (nextMonth) q.set("month", nextMonth);
    router.replace(`/${branch}/inventory/controlled?${q.toString()}`);
  }

  function downloadCsv() {
    if (!report) return;
    const blob = new Blob(["\uFEFF" + toCsv(report)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${report.fileBase}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHeader
          eyebrow="ยาควบคุม"
          title="ทะเบียนยาควบคุม"
          description="หนึ่งแผ่นต่อยาหนึ่งรายการต่อสาขาต่อเดือน · ยอดคงเหลือตามที่บันทึกตอนรับเข้าหรือจ่ายออก ไม่คำนวณย้อนใหม่"
        >
          <Link href={`/${branch}/inventory`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            กลับคลังสินค้า
          </Link>
          {report ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={downloadCsv}>
                <Download className="h-4 w-4" />
                ดาวน์โหลด CSV
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                พิมพ์ PDF
              </Button>
            </>
          ) : null}
        </PageHeader>
      </div>

      <Panel className="no-print" bodyClassName="py-3">
        {products.length === 0 ? (
          <p className="text-sm text-stone-500">
            ยังไม่มียาที่ตั้งเป็นยาควบคุม — ไปที่คลังสินค้าแล้วทำเครื่องหมายยาควบคุมก่อน จึงพิมพ์ทะเบียนได้
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              go(String(data.get("productId") ?? ""), String(data.get("month") ?? ""));
            }}
          >
            <Toolbar className="items-end">
              <label className="space-y-1 text-sm">
                <span className="font-medium text-ink">ยา</span>
                <Select name="productId" defaultValue={productId} className="min-w-56">
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </Select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-ink">เดือน</span>
                <Input name="month" type="month" defaultValue={yearMonth} className="w-44" />
              </label>
              <Button type="submit">เปิดทะเบียน</Button>
            </Toolbar>
          </form>
        )}
      </Panel>

      {products.length === 0 ? (
        <EmptyState
          title="ยังไม่มียาควบคุมในรายการ"
          hint="ตั้งค่าที่หน้าคลังก่อน หน้านี้เป็นทะเบียนสำหรับพิมพ์และดาวน์โหลดเท่านั้น"
        />
      ) : !report ? (
        <EmptyState title="เลือกยาและเดือน" hint="ทะเบียนหนึ่งแผ่นต่อยาหนึ่งรายการ" />
      ) : (
        <article className="clinic-card print-sheet relative p-4">
          {report.isDraft ? (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-semibold text-stone-200">
              ร่าง
            </p>
          ) : null}
          <header className="relative space-y-1 text-sm">
            <p className="text-center text-xs font-medium tracking-wide text-teal">
              ทะเบียนยาควบคุม — {report.clinicName} สาขา {report.branchName}
            </p>
            <h1 className="text-center text-xl font-semibold">เดือน {report.monthLabel}</h1>
            <p>
              ยา: {report.product.name}
              {report.product.genericName ? ` (${report.product.genericName})` : ""}{" "}
              {report.product.strength} {report.product.dosageForm ?? ""}
            </p>
            <p>
              ประเภทควบคุม: {report.product.controlledClass ?? "—"} · หน่วยนับ: {report.product.baseUnit} · ยอดยกมา:{" "}
              {report.broughtForward} {report.product.baseUnit}
            </p>
          </header>
          <TableShell className="relative mt-4">
            <table className="data-table min-w-[64rem] text-xs">
              <thead>
                <tr>
                  <th>#</th>
                  <th>วัน-เวลา</th>
                  <th>ประเภท</th>
                  <th>เอกสาร</th>
                  <th>ล็อต / หมดอายุ</th>
                  <th>สัตว์ (เจ้าของ)</th>
                  <th>ผู้สั่งใช้</th>
                  <th className="num">รับเข้า</th>
                  <th className="num">จ่ายออก</th>
                  <th className="num">คงเหลือ</th>
                  <th>ผู้ทำ</th>
                  <th>พยาน</th>
                  <th>หมายเหตุ</th>
                </tr>
              </thead>
              <tbody>
                {report.lines.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-6 text-center text-stone-500">
                      ไม่มีรายการในเดือนนี้
                    </td>
                  </tr>
                ) : (
                  report.lines.map((l) => (
                    <tr key={l.lineNo}>
                      <td>{l.lineNo}</td>
                      <td className="whitespace-nowrap">{l.occurredAtTh}</td>
                      <td>{l.typeTh}</td>
                      <td>{l.ref}</td>
                      <td>
                        {l.lotNo}
                        {l.expiryDate ? ` / ${l.expiryDate}` : ""}
                      </td>
                      <td>{l.petLabel || "—"}</td>
                      <td>{l.prescriber || "—"}</td>
                      <td className="num">{l.inbound}</td>
                      <td className="num">{l.outbound}</td>
                      <td className="num font-medium">{l.balanceAfter}</td>
                      <td>{l.performedBy}</td>
                      <td>{l.witness || "—"}</td>
                      <td>{l.note}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableShell>
          <p className="relative mt-4 text-sm">
            ยกมา {report.broughtForward} + รับเข้า {report.inbound} − จ่ายออก {report.outbound} = คงเหลือตามบัญชี{" "}
            {report.lastBalance} {report.product.baseUnit}
          </p>
          {report.mismatch ? (
            <div className="relative mt-2">
              <Notice tone="warn">
                ยอดที่บวกลบได้ {report.computedBalance} ไม่ตรงกับคงเหลือแถวสุดท้าย {report.lastBalance} — ไม่แก้ตัวเลขให้ตรงกัน
                (ledger เป็นบันทึกเดิม)
              </Notice>
            </div>
          ) : null}
          <p className="relative mt-6 text-xs text-stone-500">
            คงเหลือจากการนับจริง ____________ ผลต่าง ____________ เหตุผล ______________________
          </p>
          <p className="relative mt-3 text-xs text-stone-500">
            ผู้จัดทำ ______________ ผู้ควบคุม ______________ พยาน ______________ วันที่ ______________
          </p>
        </article>
      )}
    </div>
  );
}
