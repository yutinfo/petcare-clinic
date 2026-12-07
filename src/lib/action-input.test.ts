import { describe, expect, it } from "vitest";
import { z } from "zod";
import { BusinessError } from "@/modules/shared";
import { parseActionInput, paymentMethodSchema, qtyText, recordId } from "./action-input";

const lineSchema = z.object({
  ownerId: recordId("ไม่พบลูกค้า"),
  qty: qtyText("จำนวนไม่ถูกต้อง"),
});

describe("parseActionInput", () => {
  it("คืนค่าที่ผ่านการตรวจ และตัดช่องว่างของจำนวน", () => {
    const out = parseActionInput(lineSchema, {
      ownerId: "01a24f9d-e354-711d-978b-5e2428faea10",
      qty: " 2.5 ",
    });
    expect(out).toEqual({ ownerId: "01a24f9d-e354-711d-978b-5e2428faea10", qty: "2.5" });
  });

  it("รหัสที่ไม่ใช่ UUID กลายเป็น BusinessError ข้อความไทย ไม่หลุดไปถึงฐานข้อมูล", () => {
    expect(() => parseActionInput(lineSchema, { ownerId: "' OR 1=1 --", qty: "1" })).toThrow(
      new BusinessError("ไม่พบลูกค้า", "INVALID_INPUT"),
    );
  });

  it("ปฏิเสธจำนวนติดลบ เลขวิทยาศาสตร์ และวิธีชำระที่ไม่มีในระบบ", () => {
    const id = "01a24f9d-e354-711d-978b-5e2428faea10";
    expect(() => parseActionInput(lineSchema, { ownerId: id, qty: "-1" })).toThrow("จำนวนไม่ถูกต้อง");
    expect(() => parseActionInput(lineSchema, { ownerId: id, qty: "1e9" })).toThrow("จำนวนไม่ถูกต้อง");
    expect(() => parseActionInput(paymentMethodSchema, "BITCOIN")).toThrow("วิธีชำระเงินไม่ถูกต้อง");
  });
});
