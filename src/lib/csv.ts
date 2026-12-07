/**
 * สร้างเซลล์ CSV ที่ปลอดภัยเมื่อเปิดด้วย Excel/Google Sheets
 * ข้อความที่ขึ้นต้นด้วย = + - @ tab หรือ CR จะถูกตีความเป็นสูตร (CSV/formula injection)
 * เช่นเลขล็อต `=HYPERLINK("http://evil","คลิก")` — เติม ' นำหน้าให้เป็นข้อความ
 * ตัวเลขล้วน (รวมติดลบ/ทศนิยม) ปล่อยไว้ เพื่อให้คอลัมน์จำนวนยังคำนวณต่อได้
 */
const NUMBER = /^-?\d+(\.\d+)?$/;
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (!NUMBER.test(text) && FORMULA_START.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsvText(rows: unknown[][]): string {
  return rows.map((cols) => cols.map(csvCell).join(",")).join("\r\n");
}
