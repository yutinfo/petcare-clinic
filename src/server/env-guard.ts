/**
 * ตรวจค่า env ที่อันตรายถ้าหลุดไป production — เรียกตอนเซิร์ฟเวอร์เริ่ม (src/instrumentation.ts)
 * คืนรายการปัญหา (ว่าง = ผ่าน) แยกจากการโยน error เพื่อให้เทสได้
 */
const EXAMPLE_AUTH_SECRET = "dev-only-change-me-use-openssl-rand-base64-32";

export function productionEnvProblems(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];

  const secret = env.AUTH_SECRET ?? "";
  if (secret.length < 32 || secret === EXAMPLE_AUTH_SECRET || secret.startsWith("dev-only")) {
    problems.push("AUTH_SECRET ต้องเป็นค่าสุ่มอย่างน้อย 32 ตัวอักษร ไม่ใช่ค่าตัวอย่าง (openssl rand -base64 32)");
  }

  const key = env.FIELD_ENCRYPTION_KEY ?? "";
  if (Buffer.from(key, "base64").length !== 32) {
    problems.push("FIELD_ENCRYPTION_KEY ต้องเป็นคีย์ 32 ไบต์แบบ base64 (openssl rand -base64 32)");
  }

  if (!env.REDIS_URL) {
    problems.push("REDIS_URL ต้องตั้ง — rate limit และ OTP ต้องใช้ Redis ร่วมกันทุก instance");
  }

  if (env.DATABASE_URL?.includes("app_migrator")) {
    problems.push("DATABASE_URL ต้องไม่ใช้ role app_migrator — role เจ้าของตารางข้าม RLS");
  }

  if (env.DEV_TENANT_SLUG) {
    problems.push("DEV_TENANT_SLUG ต้องไม่ตั้งใน production — ทุกโดเมนจะกลายเป็นคลินิกเดโม");
  }

  return problems;
}

export function assertProductionEnv(env: Record<string, string | undefined> = process.env): void {
  if (env.NODE_ENV !== "production") return;
  const problems = productionEnvProblems(env);
  if (problems.length > 0) {
    throw new Error(`ค่า env ไม่ปลอดภัยสำหรับ production:\n- ${problems.join("\n- ")}`);
  }
}
