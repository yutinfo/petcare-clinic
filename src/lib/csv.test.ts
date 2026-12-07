import { describe, expect, it } from "vitest";
import { csvCell, toCsvText } from "./csv";

describe("csvCell", () => {
  it("กันสูตรที่ฝังมาในข้อความ", () => {
    expect(csvCell('=HYPERLINK("http://x","y")')).toBe(`"'=HYPERLINK(""http://x"",""y"")"`);
    expect(csvCell("+1+1")).toBe("'+1+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("-2+3")).toBe("'-2+3");
    expect(csvCell("\tcmd")).toBe("'\tcmd");
  });

  it("ตัวเลขล้วนไม่ถูกแตะ คอลัมน์จำนวนยังเป็นตัวเลข", () => {
    expect(csvCell("12.5000")).toBe("12.5000");
    expect(csvCell("-3")).toBe("-3");
    expect(csvCell(0)).toBe("0");
  });

  it("escape เครื่องหมายคำพูด จุลภาค และขึ้นบรรทัดใหม่", () => {
    expect(csvCell('ยา "A", 10 มก.')).toBe('"ยา ""A"", 10 มก."');
    expect(csvCell("บรรทัด1\nบรรทัด2")).toBe('"บรรทัด1\nบรรทัด2"');
    expect(csvCell(null)).toBe("");
  });

  it("toCsvText ต่อแถวด้วย CRLF", () => {
    expect(toCsvText([["a", 1], ["=b", 2]])).toBe("a,1\r\n'=b,2");
  });
});
