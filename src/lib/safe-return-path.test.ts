import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./safe-return-path";

describe("safeReturnPath", () => {
  it("คืน path ในระบบตามเดิม", () => {
    expect(safeReturnPath("/bkk/billing/tax-report?month=2026-12")).toBe("/bkk/billing/tax-report?month=2026-12");
  });

  it("ปฏิเสธลิงก์ออกนอกเว็บทุกรูปแบบ", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)", "", null]) {
      expect(safeReturnPath(bad)).toBe("/");
    }
  });
});
