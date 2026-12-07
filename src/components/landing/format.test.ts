import { describe, expect, it } from "vitest";
import type { StorefrontService } from "@/server/public-storefront";
import { buildServicesSummary, formatBaht, formatOpenStatus } from "./format";

function svc(category: StorefrontService["category"]): StorefrontService {
  return {
    code: category,
    name: category,
    category,
    description: null,
    priceSatang: 10000,
    durationMinutes: null,
    bookableOnline: false,
  };
}

describe("buildServicesSummary", () => {
  it("names only the headline lines and adds diagnostics as one clause", () => {
    const all = [
      "CONSULT",
      "VACCINE",
      "LAB",
      "IMAGING",
      "PROCEDURE",
      "GROOMING",
      "BOARDING",
    ] as const;
    expect(buildServicesSummary(all.map(svc))).toBe(
      "ตรวจรักษา วัคซีน ฝากเลี้ยง และอาบน้ำตัดขน ในที่เดียว ตรวจแล็บ และทำภาพวินิจฉัยได้ในคลินิก",
    );
  });

  it("never claims a diagnostic service the catalog does not have", () => {
    expect(buildServicesSummary([svc("CONSULT"), svc("LAB")])).toBe(
      "ตรวจรักษา ตรวจแล็บได้ในคลินิก",
    );
  });

  it("returns null when nothing customer-facing is listed", () => {
    expect(buildServicesSummary([svc("NURSING")])).toBeNull();
    expect(buildServicesSummary([])).toBeNull();
  });
});

describe("formatBaht", () => {
  it("drops satang when whole and keeps two digits otherwise", () => {
    expect(formatBaht(120000)).toBe("1,200 บาท");
    expect(formatBaht(3550)).toBe("35.50 บาท");
  });
});

describe("formatOpenStatus", () => {
  it("says tomorrow when the next opening is the following day", () => {
    expect(
      formatOpenStatus(
        { open: false, nextOpen: { day: "tue", time: "09:00" } },
        "mon",
      ),
    ).toBe("ปิดแล้ว · เปิดอีกครั้ง พรุ่งนี้ 09:00");
  });
});
