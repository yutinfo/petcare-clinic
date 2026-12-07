import { expect, type Page } from "@playwright/test";

/**
 * เปิดฟอร์มสร้างลูกค้าใหม่ที่เคาน์เตอร์
 * ปุ่มเป็น client component ถ้ากดก่อน React hydrate เสร็จ (เครื่องโหลดหนัก) คลิกจะหายเงียบ
 * จึงกดซ้ำจนกว่าช่องกรอกจะขึ้น ปุ่มนี้แค่ตั้ง creating=true กดซ้ำไม่ปิดฟอร์ม
 */
export async function openNewClientForm(page: Page) {
  const button = page.getByRole("button", { name: "สร้างลูกค้าใหม่" });
  const ownerName = page.getByLabel("ชื่อเจ้าของ");
  await expect(async () => {
    if (!(await ownerName.isVisible())) await button.click();
    await expect(ownerName).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
}
