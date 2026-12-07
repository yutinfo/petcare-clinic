// Next.js เรียก register() ครั้งเดียวตอนเซิร์ฟเวอร์เริ่ม — หยุดทันทีถ้า env ไม่ปลอดภัยสำหรับ production
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertProductionEnv } = await import("@/server/env-guard");
    assertProductionEnv();
  }
}
