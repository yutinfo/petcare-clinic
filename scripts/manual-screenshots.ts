// ถ่ายภาพหน้าจอสำหรับคู่มือ docs/manual/ จากข้อมูลตัวอย่าง (seed-demo)
// ใช้: เปิด dev server แล้วรัน `MANUAL_BASE_URL=http://localhost:3010 npx tsx scripts/manual-screenshots.ts`
// ล็อกอินบัญชีละครั้ง เพราะ staff-login จำกัด 5 ครั้งต่อ 15 นาทีต่อบัญชี
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";

const baseURL = process.env.MANUAL_BASE_URL ?? "http://localhost:3000";
const outDir = "docs/manual/img";
const viewport = { width: 1440, height: 900 };

type Shot = { file: string; path: string; fullPage?: boolean };

async function newPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    viewport,
    locale: "th-TH",
    timezoneId: "Asia/Bangkok",
  });
  return context.newPage();
}

async function save(page: Page, file: string, fullPage = false) {
  await page.waitForLoadState("networkidle");
  // ปุ่มเครื่องมือของ next dev ไม่ใช่ส่วนของแอป
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.screenshot({ path: `${outDir}/${file}`, fullPage });
  console.log(`saved ${file}`);
}

async function staffLogin(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("อีเมล").fill(email);
  await page.getByLabel("รหัสผ่าน").fill("demo1234");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await page.waitForURL(/\/bkk(\/|$)/, { timeout: 30_000 });
}

// ฐานข้อมูลที่เพิ่ง seed ยังไม่มีเคส จึงเปิดเคส walk-in ตัวอย่างให้คิวและห้องตรวจมีข้อมูล
// ใส่ --with-cases เฉพาะตอนรันกับฐานข้อมูลสำหรับคู่มือ เพราะจะสร้างลูกค้าใหม่จริง
const SAMPLE_CASES = [
  { owner: "สมชาย รักดี", phone: "0800000001", pet: "ถั่วแดง", weight: "12.5", reason: "อาเจียน 2 ครั้งตั้งแต่เมื่อคืน" },
  { owner: "วรรณา ศรีสุข", phone: "0800000002", pet: "มะลิ", weight: "3.8", reason: "เกาหูบ่อย มีกลิ่น" },
  { owner: "ณัฐพล ใจเย็น", phone: "0800000003", pet: "ปลาทู", weight: "5.1", reason: "ฉีดวัคซีนประจำปี" },
] as const;

async function openSampleCases(page: Page) {
  for (const c of SAMPLE_CASES) {
    await page.goto("/bkk/reception");
    await page.getByRole("button", { name: "สร้างลูกค้าใหม่" }).click();
    await page.getByLabel("ชื่อเจ้าของ").fill(c.owner);
    await page.getByLabel("เบอร์โทร").fill(c.phone);
    await page.getByLabel("ชื่อสัตว์").fill(c.pet);
    await page.getByRole("button", { name: "บันทึกลูกค้าแล้วไปชั่งน้ำหนัก" }).click();
    await page.getByLabel("น้ำหนัก (กก.)").fill(c.weight);
    await page.getByLabel("อาการเบื้องต้น").fill(c.reason);
    await page.getByRole("button", { name: "เปิดเคส" }).click();
    await page.waitForURL(/\/encounters\//, { timeout: 30_000 });
    console.log(`opened case for ${c.pet}`);
  }
}

async function capture(page: Page, shots: readonly Shot[]) {
  for (const shot of shots) {
    await page.goto(shot.path);
    await save(page, shot.file, shot.fullPage);
  }
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const visitor = await newPage(browser);
    await capture(visitor, [
      { file: "00-landing.png", path: "/" },
      { file: "01-login.png", path: "/login" },
    ]);

    const nune = await newPage(browser);
    await staffLogin(nune, "nune@demo.local");
    if (process.argv.includes("--with-cases")) await openSampleCases(nune);
    await capture(nune, [
      { file: "02-dashboard.png", path: "/bkk" },
      { file: "03-reception.png", path: "/bkk/reception" },
      { file: "04-queue.png", path: "/bkk/queue" },
      { file: "05-appointments.png", path: "/bkk/appointments" },
      { file: "06-clients.png", path: "/bkk/clients" },
      { file: "07-boarding.png", path: "/bkk/boarding" },
      { file: "08-grooming.png", path: "/bkk/grooming" },
      { file: "09-vaccines.png", path: "/bkk/vaccines" },
    ]);

    const ek = await newPage(browser);
    await staffLogin(ek, "ek@demo.local");
    await ek.goto("/bkk/queue");
    const encounterLink = ek.locator('a[href*="/encounters/"]').first();
    if (await encounterLink.count()) {
      await encounterLink.click();
      await ek.waitForURL(/\/encounters\//);
      await save(ek, "10-encounter.png");
    } else {
      console.warn("ไม่มีเคสในคิว ข้ามภาพห้องตรวจ");
    }

    const jo = await newPage(browser);
    await staffLogin(jo, "jo@demo.local");
    await capture(jo, [
      { file: "11-pharmacy.png", path: "/bkk/pharmacy" },
      { file: "12-inventory.png", path: "/bkk/inventory" },
    ]);

    const ann = await newPage(browser);
    await staffLogin(ann, "ann@demo.local");
    await capture(ann, [{ file: "13-billing.png", path: "/bkk/billing" }]);
    // ถ่ายขั้นสแกน QR แล้วกดยกเลิก — secret ยังไม่ถูกบันทึกจนกว่าจะยืนยันรหัส บัญชีจึงไม่เปิด MFA
    await ann.goto("/bkk/account/security");
    await ann.getByRole("button", { name: "เปิดใช้ MFA" }).click();
    await ann.getByTestId("mfa-manual-secret").waitFor();
    await save(ann, "15-account-security.png");
    await ann.getByRole("button", { name: "ยกเลิก" }).click();

    const owner = await newPage(browser);
    await owner.goto("/portal/login");
    await owner.getByLabel("เบอร์โทร").fill("0812345678");
    await owner.getByRole("button", { name: "ขอรหัส" }).click();
    const hint = owner.getByText(/รหัสสำหรับทดลอง: \d{6}/);
    await hint.waitFor();
    const code = (await hint.textContent())?.match(/\d{6}/)?.[0] ?? "";
    await owner.getByLabel("รหัส 6 หลัก").fill(code);
    await owner.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await owner.waitForURL(/\/portal(\/|$)/);
    await save(owner, "14-portal.png");
  } finally {
    await browser.close();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
