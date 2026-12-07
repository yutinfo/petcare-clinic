"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bangkokBusinessDate } from "@/modules/shared/date";
import { EmptyState, Field, Notice, PageHeader, Panel, TableShell, Toolbar } from "@/components/staff/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { receiveAction } from "./actions";

type Stock = {
  productId: string;
  productName: string;
  productCode: string;
  baseUnit: string;
  lotNo: string;
  expiryDate: string | null;
  qtyBase: string;
  type: string;
};

type Product = { id: string; name: string; code: string };

const PRODUCT_TYPE_LABEL: Record<string, string> = {
  DRUG: "ยา",
  VACCINE: "วัคซีน",
  CONSUMABLE: "เวชภัณฑ์",
  FOOD: "อาหารสัตว์",
  RETAIL: "สินค้าหน้าร้าน",
  SUPPLEMENT: "อาหารเสริม",
};

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function InventoryDesk({
  branch,
  stock,
  products,
}: {
  branch: string;
  stock: Stock[];
  products: Product[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const today = bangkokBusinessDate();
  const soon = addDays(today, 30);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return stock.filter(
      (s) =>
        q.length < 1 ||
        s.productName.toLowerCase().includes(q) ||
        s.productCode.toLowerCase().includes(q) ||
        s.lotNo.toLowerCase().includes(q),
    );
  }, [filter, stock]);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="คลังสินค้า"
        title="ยอดคงเหลือตามล็อต"
        description="รับของเข้าเป็นล็อตพร้อมวันหมดอายุ · ตัดสต็อกด้วยรายการเคลื่อนไหวเท่านั้น"
      >
        <Link href={`/${branch}/inventory/alerts`} className={buttonVariants({ variant: "outline" })}>
          แจ้งเตือนสต็อก
        </Link>
        <Link href={`/${branch}/inventory/controlled`} className={buttonVariants({ variant: "outline" })}>
          ทะเบียนยาควบคุม
        </Link>
        <Button
          type="button"
          onClick={() => {
            setMsg(null);
            setReceiveOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          รับสินค้าเข้า
        </Button>
      </PageHeader>

      {ok ? <Notice tone="ok">{ok}</Notice> : null}

      <Panel
        title={`สต็อกคงเหลือ · ${rows.length} ล็อต`}
        actions={
          <Toolbar>
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="ค้นชื่อยา / รหัส / ล็อต"
              aria-label="ค้นชื่อยา รหัส หรือล็อต"
              className="h-8 w-56 sm:w-64"
            />
          </Toolbar>
        }
        flush
      >
        {rows.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="ยังไม่มีสต็อก"
              hint={filter.trim() ? "ไม่พบรายการที่ตรงกับคำค้น" : "กดปุ่มรับสินค้าเข้าด้านบน แล้วยอดจะโชว์ตามล็อต"}
            />
          </div>
        ) : (
          <TableShell>
            <table className="data-table">
              <thead>
                <tr>
                  <th>สินค้า</th>
                  <th className="hidden md:table-cell">ประเภท</th>
                  <th>ล็อต</th>
                  <th>วันหมดอายุ</th>
                  <th className="num">คงเหลือ</th>
                  <th>หน่วย</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const expired = s.expiryDate !== null && s.expiryDate < today;
                  const warning = s.expiryDate !== null && !expired && s.expiryDate <= soon;
                  return (
                    <tr key={`${s.productId}-${s.lotNo}`}>
                      <td>
                        <span className="font-medium text-ink">{s.productName}</span>
                        <span className="block text-xs text-stone-500">{s.productCode}</span>
                      </td>
                      <td className="hidden text-stone-600 md:table-cell">
                        {PRODUCT_TYPE_LABEL[s.type] ?? s.type}
                      </td>
                      <td className="font-mono text-xs text-stone-600">{s.lotNo}</td>
                      <td className={expired ? "font-medium text-rose-700" : warning ? "text-amber-700" : ""}>
                        {s.expiryDate ?? "—"}
                        {expired ? " · หมดอายุ" : warning ? " · ใกล้หมด" : ""}
                      </td>
                      <td className="num font-medium">{s.qtyBase}</td>
                      <td className="text-stone-600">{s.baseUnit}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableShell>
        )}
      </Panel>

      <Dialog
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        title="รับสินค้าเข้าล็อต"
        size="md"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            start(async () => {
              const res = await receiveAction(branch, {
                productId: String(data.get("productId")),
                qty: String(data.get("qty")),
                lotNo: String(data.get("lotNo")),
                expiryDate: String(data.get("expiryDate") || "") || undefined,
              });
              if (!res.ok) {
                setOk(null);
                setMsg(res.message);
              } else {
                setMsg(null);
                setOk(`รับเข้าแล้ว ${res.number}`);
                setReceiveOpen(false);
                form.reset();
                router.refresh();
              }
            });
          }}
        >
          {msg ? <Notice>{msg}</Notice> : null}
          <Field label="สินค้า">
            <Select name="productId" required>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="จำนวน (หน่วยฐาน)">
              <Input name="qty" placeholder="เช่น 100" inputMode="decimal" required />
            </Field>
            <Field label="เลขล็อต">
              <Input name="lotNo" required />
            </Field>
          </div>
          <Field label="วันหมดอายุ">
            <Input name="expiryDate" type="date" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setReceiveOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "กำลังบันทึก…" : "บันทึกรับเข้า"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
