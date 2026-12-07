import { expect, test } from "@playwright/test";
import { Secret, TOTP } from "otpauth";

function generateTotp(email: string, secretBase32: string): string {
  return new TOTP({
    issuer: "PetCare",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secretBase32),
  }).generate();
}

test("ลงทะเบียน MFA → ออกจากระบบ → ล็อกอินด้วย TOTP → ล็อกอินด้วยรหัสกู้คืน → ปิด MFA", async ({
  page,
}) => {
  const email = "ann@demo.local";
  let secretBase32 = "";
  let mfaEnabled = false;

  try {
    // 1. ล็อกอินด้วยบัญชีแอน (ยังไม่มี MFA)
    await page.goto("/login");
    await page.getByLabel("อีเมล").fill(email);
    await page.getByLabel("รหัสผ่าน").fill("demo1234");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await page.waitForURL(/\/bkk(\/|$)/, { timeout: 30_000 });

    // 2. ไปที่หน้าความปลอดภัยบัญชีจากลิงก์ในแถบด้านข้าง
    await page.getByRole("link", { name: "ความปลอดภัยบัญชี" }).first().click();
    await page.waitForURL(/\/bkk\/account\/security/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "ความปลอดภัยบัญชี" })).toBeVisible();

    // 3. เริ่มเปิดใช้ MFA และอ่านรหัสลับจากหน้าจอ
    await page.getByRole("button", { name: "เปิดใช้ MFA" }).click();
    const secretEl = page.getByTestId("mfa-manual-secret");
    await expect(secretEl).toBeVisible();
    secretBase32 = (await secretEl.innerText()).replace(/\s+/g, "");
    expect(secretBase32.length).toBeGreaterThanOrEqual(16);

    // 4. ยืนยันด้วย TOTP 6 หลักที่คำนวณจาก secret
    await page.getByLabel("รหัส 6 หลักจากแอป").fill(generateTotp(email, secretBase32));
    await page.getByRole("button", { name: "ยืนยันเปิดใช้ MFA" }).click();

    const codesList = page.getByTestId("mfa-recovery-codes").locator("li");
    await expect(codesList).toHaveCount(10);
    mfaEnabled = true;

    const recoveryCodes = await codesList.allInnerTexts();
    expect(recoveryCodes[0]).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);

    // 5. ออกจากระบบแล้วล็อกอินใหม่ด้วย TOTP
    await page.getByRole("button", { name: "ออกจากระบบ" }).first().click();
    await page.waitForURL(/\/login/, { timeout: 15_000 });

    await page.getByLabel("อีเมล").fill(email);
    await page.getByLabel("รหัสผ่าน").fill("demo1234");
    await page.getByLabel(/รหัส 6 หลัก/).fill(generateTotp(email, secretBase32));
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await page.waitForURL(/\/bkk(\/|$)/, { timeout: 30_000 });

    // 6. ออกจากระบบแล้วล็อกอินใหม่ด้วยรหัสกู้คืน
    await page.getByRole("button", { name: "ออกจากระบบ" }).first().click();
    await page.waitForURL(/\/login/, { timeout: 15_000 });

    await page.getByLabel("อีเมล").fill(email);
    await page.getByLabel("รหัสผ่าน").fill("demo1234");
    await page.getByLabel(/รหัส 6 หลัก/).fill(recoveryCodes[0]);
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await page.waitForURL(/\/bkk(\/|$)/, { timeout: 30_000 });

    // 7. ตรวจว่ารหัสกู้คืนเหลือ 9 และปิด MFA เพื่อคืนสภาพบัญชีเดโม
    await page.goto("/bkk/account/security");
    await expect(page.getByText("9 รหัส")).toBeVisible();

    await page.getByRole("button", { name: "ปิด MFA" }).click();
    await page.getByLabel(/รหัส 6 หลัก หรือรหัสกู้คืน/).fill(generateTotp(email, secretBase32));
    await page.getByRole("button", { name: "ยืนยันปิด MFA" }).click();
    await expect(page.getByText("ปิดการใช้งาน MFA เรียบร้อยแล้ว")).toBeVisible();
    mfaEnabled = false;
  } finally {
    // คืนสภาพบัญชีเดโมเสมอหากเทสล้มกลางทางหลังเปิด MFA แล้ว
    if (mfaEnabled && secretBase32) {
      await page.goto("/bkk/account/security").catch(() => undefined);
      const disableBtn = page.getByRole("button", { name: "ปิด MFA" });
      if (await disableBtn.isVisible().catch(() => false)) {
        await disableBtn.click();
        await page.getByLabel(/รหัส 6 หลัก หรือรหัสกู้คืน/).fill(generateTotp(email, secretBase32));
        await page.getByRole("button", { name: "ยืนยันปิด MFA" }).click();
      }
    }
  }
});
