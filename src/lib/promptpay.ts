/**
 * สร้าง payload ของ Thai QR Payment (PromptPay) ตามมาตรฐาน EMVCo
 * สแกนด้วยแอปธนาคารแล้วยอดเงินขึ้นตรงตามบิล ไม่ต้องให้ลูกค้าพิมพ์ยอดเอง
 * ไม่ติดต่อธนาคาร — พนักงานยังต้องตรวจว่าเงินเข้าก่อนกดรับชำระ
 */

const AID_PROMPTPAY = "A000000677010111";

export type PromptPayTarget =
  | { kind: "MOBILE"; value: string } // 10 หลัก 0XXXXXXXXX
  | { kind: "TAX_ID"; value: string } // เลขประจำตัวผู้เสียภาษี/บัตรประชาชน 13 หลัก
  | { kind: "EWALLET"; value: string }; // 15 หลัก

export function parsePromptPayId(raw: string): PromptPayTarget | null {
  const digits = raw.replace(/[^0-9]/g, "");
  if (/^0[0-9]{9}$/.test(digits)) return { kind: "MOBILE", value: digits };
  if (/^[0-9]{13}$/.test(digits)) return { kind: "TAX_ID", value: digits };
  if (/^[0-9]{15}$/.test(digits)) return { kind: "EWALLET", value: digits };
  return null;
}

function tlv(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) ตามที่ EMVCo กำหนดสำหรับฟิลด์ 63 */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(input)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** แปลงสตางค์เป็นข้อความ "บาท.สตางค์" โดยไม่ผ่านเลขทศนิยม (AGENTS.md §3 ข้อ 1) */
export function satangToAmountText(satang: number): string {
  if (!Number.isSafeInteger(satang) || satang <= 0) {
    throw new Error("ยอดเงินสำหรับ QR ต้องเป็นจำนวนเต็มสตางค์ที่มากกว่าศูนย์");
  }
  return `${Math.floor(satang / 100)}.${String(satang % 100).padStart(2, "0")}`;
}

export function promptPayPayload(target: PromptPayTarget, amountSatang?: number): string {
  const account =
    target.kind === "MOBILE"
      ? tlv("01", `0066${target.value.slice(1)}`)
      : target.kind === "TAX_ID"
        ? tlv("02", target.value)
        : tlv("03", target.value);

  const body = [
    tlv("00", "01"),
    tlv("01", amountSatang === undefined ? "11" : "12"), // 11 = ใช้ซ้ำได้, 12 = ใช้ครั้งเดียวพร้อมยอด
    tlv("29", tlv("00", AID_PROMPTPAY) + account),
    tlv("58", "TH"),
    tlv("53", "764"), // THB
    ...(amountSatang === undefined ? [] : [tlv("54", satangToAmountText(amountSatang))]),
  ].join("");

  const withCrcTag = `${body}6304`;
  return withCrcTag + crc16(withCrcTag);
}
