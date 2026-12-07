import { z } from "zod";
import { BusinessError } from "@/modules/shared";

// Server action เป็น endpoint สาธารณะ: อาร์กิวเมนต์มาจาก client ได้ทุกรูป ไม่ใช่แค่ที่ TypeScript บอก
export function parseActionInput<T extends z.ZodType>(schema: T, raw: unknown): z.output<T> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new BusinessError(parsed.error.issues[0]?.message ?? "ข้อมูลที่ส่งมาไม่ถูกต้อง", "INVALID_INPUT");
  }
  return parsed.data;
}

export const recordId = (message: string) => z.uuid(message);

export const paymentMethodSchema = z.enum(["CASH", "PROMPTPAY", "CREDIT_CARD"], {
  message: "วิธีชำระเงินไม่ถูกต้อง",
});

export const qtyText = (message: string) =>
  z.string().trim().regex(/^\d{1,7}(\.\d{1,4})?$/, message);

export const bahtText = (message: string) => z.string().trim().max(20, message);
