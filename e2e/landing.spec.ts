import { expect, test } from "@playwright/test";

test("หน้าแรกแสดงราคาจากแคตตาล็อกจริง ไม่โชว์ยาสั่งจ่าย และพาไปจองคิวได้", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const prices = page.locator("#prices");
  const consultRow = prices.getByText("ค่าตรวจร่างกาย").locator("xpath=ancestor::li[1]");
  await expect(consultRow).toContainText("350 บาท");

  const shop = page.locator("#shop");
  await expect(shop).toContainText("อาหารเม็ด 3 กก.");
  await expect(shop).not.toContainText("Amoxicillin");
  await expect(page.locator("body")).not.toContainText("วัคซีนพิษสุนัขบ้า (ขวด)");

  await expect(page.locator("#contact")).toContainText("02-000-0000");

  await page.getByRole("link", { name: "จองคิวออนไลน์" }).first().click();
  await page.waitForURL(/\/portal\/login/);
});
