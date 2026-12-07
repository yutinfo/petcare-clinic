import { expect, test, type Browser, type Page } from "@playwright/test";
import { openNewClientForm } from "./reception";

async function login(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("อีเมล").fill(email);
  await page.getByLabel("รหัสผ่าน").fill("demo1234");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await page.waitForURL(/\/bkk(\/|$)/, { timeout: 30_000 });
  return page;
}

test("จ่ายยาควบคุมต้องมีพยานคนละคนยืนยันรหัสผ่าน รหัสผิดไม่จ่าย รหัสถูกจ่ายและออกฉลาก", async ({ browser }) => {
  const stamp = Date.now().toString().slice(-6);
  const petName = `ยาคุม${stamp}`;

  const reception = await login(browser, "nune@demo.local");
  await reception.goto("/bkk/reception");
  await openNewClientForm(reception);
  await reception.getByLabel("ชื่อเจ้าของ").fill(`เจ้าของ${stamp}`);
  await reception.getByLabel("เบอร์โทร").fill(`086${stamp}0`);
  await reception.getByLabel("ชื่อสัตว์").fill(petName);
  await reception.getByRole("button", { name: "บันทึกลูกค้าแล้วไปชั่งน้ำหนัก" }).click();
  await reception.getByLabel("น้ำหนัก (กก.)").fill("5");
  await reception.getByLabel("อาการเบื้องต้น").fill("ปวดข้อ");
  await reception.getByRole("button", { name: "เปิดเคส" }).click();
  await reception.waitForURL(/\/bkk\/encounters\/[0-9a-f-]{36}/, { timeout: 30_000 });
  const encounterUrl = reception.url();

  const vet = await login(browser, "ek@demo.local");
  await vet.goto(encounterUrl);
  await vet.getByRole("button", { name: "สั่งยา", exact: true }).click();
  const drug = vet.locator('select[name="productId"]');
  const prednisolone = await drug.locator("option", { hasText: "Prednisolone" }).first().getAttribute("value");
  await drug.selectOption(prednisolone!);
  await vet.getByLabel("ขนาด (มก./กก.)").fill("1");
  await vet.getByLabel("จำนวนวัน").fill("1");
  await vet.getByRole("button", { name: "บันทึกใบสั่งยา" }).click();

  const pharmacy = await login(browser, "jo@demo.local");
  const row = pharmacy.getByRole("row").filter({ hasText: petName });
  await expect(async () => {
    await pharmacy.goto("/bkk/pharmacy");
    await expect(row).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await expect(row).toContainText("ยาควบคุม");
  await row.getByRole("button", { name: "จ่ายยาควบคุม (มีพยาน)" }).click();

  const dialog = pharmacy.getByRole("dialog", { name: "พยานร่วมจ่ายยาควบคุม" });
  const witness = dialog.locator('select[name="witnessId"]');
  await expect(witness.locator("option", { hasText: "โจ คลังยา" })).toHaveCount(0);
  await witness.selectOption({ label: "แอน ผู้จัดการ · ผู้จัดการสาขา" });

  await dialog.getByLabel("รหัสผ่านของพยาน").fill("not-the-password");
  await pharmacy.getByRole("button", { name: "ยืนยันและจ่ายยา" }).click();
  await expect(dialog.getByText("ยืนยันพยานไม่ผ่าน")).toBeVisible();
  await expect(row).toBeVisible();

  await dialog.getByLabel("รหัสผ่านของพยาน").fill("demo1234");
  await pharmacy.getByRole("button", { name: "ยืนยันและจ่ายยา" }).click();
  await expect(pharmacy.getByText("ฉลากยา · 50×30 mm")).toBeVisible();
  await expect(pharmacy.getByText(`ชื่อสัตว์: ${petName}`)).toBeVisible();
  await expect(row).toHaveCount(0);
});
