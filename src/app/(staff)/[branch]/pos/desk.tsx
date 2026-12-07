"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { OwnerPetPicker } from "@/components/staff/owner-pet-picker";
import { PromptPayQr } from "@/components/staff/promptpay-qr";
import { PAYMENT_METHOD } from "@/components/staff/labels";
import { EmptyState, Field, Notice, Panel, Toolbar } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { parsePromptPayId } from "@/lib/promptpay";
import { formatSatangTh } from "@/modules/shared/money";
import type { ChargeView } from "@/modules/billing";
import { addPosLineAction, checkoutAction } from "./actions";

type Product = {
  id: string;
  name: string;
  defaultPriceSatang: number;
  baseUnit: string;
  qtyOnHand: string;
  requiresPrescription: boolean;
  type: string;
};

type Recent = {
  id: string;
  number: string;
  ownerName: string;
  grandTotalSatang: number;
};

export function PosDesk({
  branch,
  products,
  openCharges,
  recent,
  cashShiftOpen,
  promptPayId,
}: {
  branch: string;
  products: Product[];
  openCharges: ChargeView[];
  recent: Recent[];
  cashShiftOpen: boolean;
  promptPayId: string | null;
}) {
  const router = useRouter();
  const tPromptPay = useTranslations("promptpay");
  const confirm = useConfirm();
  const [ownerId, setOwnerId] = useState<string | null>(openCharges[0]?.ownerId ?? null);
  const [ownerName, setOwnerName] = useState(openCharges[0]?.ownerName ?? "");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [showPromptPayQr, setShowPromptPayQr] = useState(false);

  const hasValidPromptPay = useMemo(
    () => Boolean(promptPayId && parsePromptPayId(promptPayId)),
    [promptPayId],
  );

  const visible = products.filter(
    (p) =>
      !p.requiresPrescription &&
      (filter.trim().length < 1 || p.name.toLowerCase().includes(filter.toLowerCase())),
  );
  const ownerCharges = useMemo(
    () => openCharges.filter((c) => !ownerId || c.ownerId === ownerId),
    [openCharges, ownerId],
  );
  const total = ownerCharges.reduce((s, c) => s + c.amountSatang, 0);

  const waitingOwners = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number }>();
    for (const c of openCharges) {
      const cur = map.get(c.ownerId) ?? { name: c.ownerName ?? "ลูกค้า", total: 0, count: 0 };
      cur.total += c.amountSatang;
      cur.count += 1;
      map.set(c.ownerId, cur);
    }
    return [...map.entries()];
  }, [openCharges]);

  function pay(method: Parameters<typeof checkoutAction>[2]) {
    if (!ownerId || pending) return;
    start(async () => {
      if (!(await confirm({
        title: "ยืนยันรับชำระเงิน",
        body: `รับชำระด้วย${PAYMENT_METHOD[method]} จำนวน ${formatSatangTh(total)} บาท จากคุณ ${ownerName}?`,
        confirmLabel: "ยืนยันรับชำระ",
      }))) return;
      const res = await checkoutAction(branch, ownerId, method);
      if (res && !res.ok) setMsg(res.message);
    });
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className="min-w-0 space-y-4">
        {!cashShiftOpen ? (
          <Notice tone="warn">
            ยังไม่เปิดกะเงินสด — รับเงินสดไม่ได้จนกว่าจะ{" "}
            <Link href={`/${branch}/billing`} className="underline">
              เปิดกะ
            </Link>
          </Notice>
        ) : null}
        <Panel bodyClassName="space-y-3">
          <Toolbar className="items-start">
            <div className="min-w-0 flex-[2_1_14rem] space-y-1">
              <p className="text-sm font-medium">เลือกลูกค้าก่อนคิดเงิน</p>
              <OwnerPetPicker
                branch={branch}
                mode="owner"
                placeholder="ค้นชื่อหรือเบอร์"
                selectedLabel={ownerName ? `กำลังคิดเงิน: ${ownerName}` : undefined}
                onPickOwner={(owner) => {
                  setOwnerId(owner.id);
                  setOwnerName(owner.displayName);
                  setShowPromptPayQr(false);
                }}
              />
            </div>
            <Field label="ค้นสินค้า" className="min-w-0 flex-[1_1_11rem]">
              <Input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="ชื่อหรือบาร์โค้ด"
                aria-label="ค้นสินค้า"
              />
            </Field>
          </Toolbar>
          {waitingOwners.length > 0 ? (
            <div>
              <p className="mb-2 text-sm text-stone-500">ค้างชำระ</p>
              <div className="flex flex-wrap gap-2">
                {waitingOwners.map(([id, info]) => (
                  <Button
                    key={id}
                    type="button"
                    size="sm"
                    variant={ownerId === id ? "default" : "subtle"}
                    aria-pressed={ownerId === id}
                    disabled={pending}
                    onClick={() => {
                      setOwnerId(id);
                      setOwnerName(info.name);
                      setShowPromptPayQr(false);
                    }}
                    className="h-auto min-h-8 whitespace-normal py-1.5 text-left"
                  >
                    {info.name} · {formatSatangTh(info.total)}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
        </Panel>
        {!ownerId ? (
          <EmptyState title="ยังไม่ได้เลือกลูกค้า" hint="ค้นด้านบน หรือกดชื่อจากรายการค้างชำระ แล้วค่อยแตะสินค้า" />
        ) : (
          <>
            {visible.length === 0 ? (
              <EmptyState title="ไม่พบสินค้าหน้าร้าน" hint="ยาที่ต้องมีใบสั่งจะไม่โชว์ที่นี่ — จ่ายที่ห้องยา" />
            ) : (
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-4">
                {visible.map((p) => {
                  const outOfStock = Number(p.qtyOnHand) <= 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!ownerId || pending || outOfStock}
                      className="clinic-card min-w-0 wrap-break-word p-3 text-left focus-visible:outline-2 focus-visible:outline-teal disabled:opacity-50"
                      onClick={() =>
                        start(async () => {
                          if (!ownerId || outOfStock) return;
                          const res = await addPosLineAction(branch, { ownerId, productId: p.id, qty: "1" });
                          if (!res.ok) setMsg(res.message);
                          else router.refresh();
                        })
                      }
                    >
                      <p className="font-medium">{p.name}</p>
                      <p className="mt-1 text-sm font-semibold tabular-nums text-teal">
                        {formatSatangTh(p.defaultPriceSatang)} บาท
                      </p>
                      <p className={`text-[13px] ${outOfStock ? "text-rose-700" : "text-stone-600"}`}>
                        {outOfStock ? "หมดสต็อก — รับของเข้าที่คลังก่อน" : `คงเหลือ ${p.qtyOnHand} ${p.baseUnit}`}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-4rem)] lg:self-start lg:overflow-y-auto">
        <Panel title={`บิลนี้${ownerName ? ` · ${ownerName}` : ""}`} bodyClassName="space-y-3">
          {msg ? <Notice>{msg}</Notice> : null}
          {ownerCharges.length === 0 ? (
            <p className="text-sm text-stone-500">ยังไม่มีรายการ — แตะสินค้า หรือปิดเคสจากห้องตรวจ</p>
          ) : (
            <ul className="max-h-64 divide-y divide-stone-100 overflow-y-auto text-sm">
              {ownerCharges.map((c) => (
                <li key={c.id} className="flex justify-between gap-2 py-1.5">
                  <span>
                    {c.description}
                    {c.petName ? <span className="block text-[13px] text-stone-500">{c.petName}</span> : null}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatSatangTh(c.amountSatang)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-stone-100 pt-3 text-xl font-semibold tabular-nums">
            รวม {formatSatangTh(total)} บาท
          </p>
          {showPromptPayQr && hasValidPromptPay && promptPayId && ownerId && total > 0 ? (
            <div className="space-y-2">
              <PromptPayQr promptPayId={promptPayId} amountSatang={total} />
              <Button
                className="w-full"
                disabled={pending}
                onClick={() => pay("PROMPTPAY")}
              >
                {tPromptPay("confirmPaid")}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                disabled={pending}
                onClick={() => setShowPromptPayQr(false)}
              >
                {tPromptPay("cancel")}
              </Button>
            </div>
          ) : (
            <div className="grid gap-2">
              {(["CASH", "PROMPTPAY", "CREDIT_CARD"] as const).map((m) => (
                <Button
                  key={m}
                  variant={m === "CASH" ? "default" : "outline"}
                  disabled={!ownerId || total === 0 || pending || (m === "CASH" && !cashShiftOpen)}
                  onClick={() => {
                    if (m === "PROMPTPAY" && hasValidPromptPay) {
                      setShowPromptPayQr(true);
                      return;
                    }
                    pay(m);
                  }}
                >
                  ชำระด้วย{PAYMENT_METHOD[m]}
                </Button>
              ))}
              {!hasValidPromptPay ? (
                <p className="text-sm text-stone-500">{tPromptPay("notConfiguredNote")}</p>
              ) : null}
            </div>
          )}
        </Panel>
        {recent.length > 0 ? (
          <Panel title="ใบเสร็จล่าสุด">
            <ul className="divide-y divide-stone-100 text-sm">
              {recent.slice(0, 6).map((inv) => (
                <li key={inv.id}>
                  <Link href={`/${branch}/pos?invoice=${inv.id}`} className="flex justify-between gap-2 py-1.5 hover:underline">
                    <span>
                      {inv.number}
                      <span className="block text-[13px] text-stone-500">{inv.ownerName}</span>
                    </span>
                    <span className="tabular-nums">{formatSatangTh(inv.grandTotalSatang)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </aside>
    </div>
  );
}
