import { describe, expect, it } from "vitest";
import { crc16, parsePromptPayId, promptPayPayload, satangToAmountText } from "./promptpay";

describe("crc16", () => {
  it("ตรงค่าตรวจมาตรฐานของ CRC-16/CCITT-FALSE", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
});

describe("promptPayPayload", () => {
  it("QR ใช้ซ้ำได้ (ไม่ระบุยอด) ตรงกับตัวอย่างอ้างอิง", () => {
    expect(promptPayPayload({ kind: "MOBILE", value: "0000000000" })).toBe(
      "00020101021129370016A000000677010111011300660000000005802TH530376463048956",
    );
  });

  it("ระบุยอดแล้วเป็น QR ใช้ครั้งเดียว (01=12) มีฟิลด์ 54 และ CRC ตรงกับเนื้อหา", () => {
    const payload = promptPayPayload({ kind: "MOBILE", value: "0812345678" }, 422);
    expect(payload).toContain("010212");
    expect(payload).toContain("01130066812345678");
    expect(payload).toContain("54044.22");
    expect(payload.slice(-4)).toBe(crc16(payload.slice(0, -4)));
  });

  it("เลขผู้เสียภาษีใช้แท็ก 02 และ e-Wallet ใช้แท็ก 03", () => {
    expect(promptPayPayload({ kind: "TAX_ID", value: "1234567890123" }, 100)).toContain(
      "02131234567890123",
    );
    expect(promptPayPayload({ kind: "EWALLET", value: "123456789012345" }, 100)).toContain(
      "0315123456789012345",
    );
  });
});

describe("satangToAmountText", () => {
  it("แปลงสตางค์โดยไม่ผ่านเลขทศนิยม", () => {
    expect(satangToAmountText(5)).toBe("0.05");
    expect(satangToAmountText(123456)).toBe("1234.56");
    expect(satangToAmountText(100)).toBe("1.00");
  });

  it("ปฏิเสธยอดศูนย์ ติดลบ หรือไม่ใช่จำนวนเต็ม", () => {
    expect(() => satangToAmountText(0)).toThrow();
    expect(() => satangToAmountText(-100)).toThrow();
    expect(() => satangToAmountText(1.5)).toThrow();
  });
});

describe("parsePromptPayId", () => {
  it("รับเบอร์มือถือที่มีขีด เลข 13 หลัก และ 15 หลัก", () => {
    expect(parsePromptPayId("081-234-5678")).toEqual({ kind: "MOBILE", value: "0812345678" });
    expect(parsePromptPayId("1234567890123")?.kind).toBe("TAX_ID");
    expect(parsePromptPayId("123456789012345")?.kind).toBe("EWALLET");
  });

  it("รูปแบบอื่นคืน null", () => {
    expect(parsePromptPayId("12345")).toBeNull();
    expect(parsePromptPayId("1812345678")).toBeNull();
  });
});
