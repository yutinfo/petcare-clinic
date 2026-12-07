import { describe, expect, it } from "vitest";
import { daysUntilExpiry, expiryBand } from "./alerts";

describe("daysUntilExpiry", () => {
  it("นับเป็นวันปฏิทิน ข้ามเดือนและปีอธิกสุรทินได้", () => {
    expect(daysUntilExpiry("2026-12-07", "2026-12-07")).toBe(0);
    expect(daysUntilExpiry("2027-01-06", "2026-12-07")).toBe(30);
    expect(daysUntilExpiry("2028-03-01", "2028-02-28")).toBe(2);
    expect(daysUntilExpiry("2026-12-06", "2026-12-07")).toBe(-1);
  });
});

describe("expiryBand", () => {
  it("แบ่งช่วงหมดแล้ว / ใน 30 วัน / ใน 60 วัน / ยังไกล", () => {
    expect(expiryBand(-1)).toBe("EXPIRED");
    expect(expiryBand(0)).toBe("WITHIN_30");
    expect(expiryBand(30)).toBe("WITHIN_30");
    expect(expiryBand(31)).toBe("WITHIN_60");
    expect(expiryBand(60)).toBe("WITHIN_60");
    expect(expiryBand(61)).toBeNull();
  });
});
