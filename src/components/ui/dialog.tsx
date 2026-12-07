"use client";

import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const WIDTH = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
} as const;

/**
 * กล่องโต้ตอบแบบ native `<dialog>`: โฟกัสวนอยู่ในกล่อง กด Esc ปิดได้ อ่านได้กับ screen reader
 * ฟอร์มสร้าง/แก้ไขเปิดในนี้ แทนการพาไปหน้าใหม่
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  size = "md",
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: keyof typeof WIDTH;
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={cn("clinic-dialog", WIDTH[size])}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open ? (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-3.5">
            <div className="min-w-0">
              <h2 id={titleId} className="text-base font-semibold text-ink">
                {title}
              </h2>
              {description ? <p className="mt-0.5 text-sm text-stone-500">{description}</p> : null}
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label="ปิด" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer ? (
            <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-3">
              {footer}
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}

type ConfirmOptions = {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
};

const ConfirmContext = createContext<((opts: ConfirmOptions) => Promise<boolean>) | null>(null);

/** ใส่ครั้งเดียวที่ shell แล้วเรียก `useConfirm()` ได้ทุกที่ใต้มัน */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);

  // ผู้เรียกมักเรียก confirm() ใน startTransition(async …) ถ้าตั้ง state ตรงนั้น React จะรวมเข้า
  // transition และยังไม่วาดกล่องจนกว่า action จะจบ ซึ่งจบไม่ได้เพราะรอคำตอบจากกล่องนี้ — เลื่อนไป microtask
  // ให้หลุดจาก transition
  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => queueMicrotask(() => setPending({ ...opts, resolve }))),
    [],
  );

  function settle(ok: boolean) {
    pending?.resolve(ok);
    setPending(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={pending !== null}
        onClose={() => settle(false)}
        title={pending?.title ?? ""}
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => settle(false)}>
              {pending?.cancelLabel ?? "ยกเลิก"}
            </Button>
            <Button
              type="button"
              variant={pending?.tone === "danger" ? "danger" : "default"}
              autoFocus
              onClick={() => settle(true)}
            >
              {pending?.confirmLabel ?? "ยืนยัน"}
            </Button>
          </>
        }
      >
        {pending?.body ? <p className="text-sm text-stone-600">{pending.body}</p> : null}
      </Dialog>
    </ConfirmContext.Provider>
  );
}

/** `if (!(await confirm({ title: "ยกเลิกบิลนี้?", tone: "danger" }))) return;` */
export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm ต้องอยู่ใต้ ConfirmProvider");
  return confirm;
}
