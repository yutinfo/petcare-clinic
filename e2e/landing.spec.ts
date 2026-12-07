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

test("รูปทุกภาพบนหน้าแรกโหลดได้ ไม่มีรูปแตกหรือ 404", async ({ page }) => {
  const failedImages: string[] = [];
  page.on("response", (res) => {
    if (res.request().resourceType() === "image" && res.status() >= 400) {
      failedImages.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto("/");
  const images = page.locator("img");
  const count = await images.count();
  expect(count).toBeGreaterThan(0);

  // รูปที่ lazy-load จะโหลดเมื่อเลื่อนถึง จึงเลื่อนไปทีละภาพก่อนตรวจ
  for (let i = 0; i < count; i++) {
    const img = images.nth(i);
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(
        () => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
        { message: `รูปที่ ${i + 1} (${await img.getAttribute("src")}) โหลดไม่ได้` },
      )
      .toBe(true);
  }

  expect(failedImages).toEqual([]);
});
