import { randomInt } from "node:crypto";
import { headers } from "next/headers";
import { prisma } from "@/server/db/prisma";
import th from "@/lib/i18n/messages/th.json";
import {
  OTP_REQUEST_MAX,
  OTP_VERIFY_MAX,
  authClientIp,
  consumeAuthRateLimit,
} from "./rate-limit";
import { getAuthRedis } from "./redis";

const TTL_SECONDS = 300;
const memory = new Map<string, { code: string; exp: number }>();

function digitsOnly(phone: string) {
  return phone.replace(/\D/g, "");
}

export function generateOtp(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function canEchoOwnerOtp(): boolean {
  return process.env.NODE_ENV === "development" || process.env.OTP_DEV_ECHO === "1";
}

type OtpIssueError = "invalidPhone" | "otpRateLimited" | "otpUnavailable";

function otpIssueError(error: OtpIssueError) {
  // route API เดิมยังใช้ข้อความไทย ส่วนฟอร์มแปลจากคีย์ตามภาษาที่เลือก
  return { ok: false as const, error, message: th.portal[error] };
}

export async function issueOwnerOtp(phoneRaw: string) {
  const phone = digitsOnly(phoneRaw);
  if (phone.length < 9) return otpIssueError("invalidPhone");
  const ip = authClientIp(await headers());
  if (!(await consumeAuthRateLimit("otp-req", phone, OTP_REQUEST_MAX, ip))) {
    return otpIssueError("otpRateLimited");
  }
  if (!canEchoOwnerOtp()) return otpIssueError("otpUnavailable");

  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user || user.status !== "ACTIVE") return { ok: true as const };

  const code = generateOtp();
  await storeOwnerOtp(phone, code);
  return { ok: true as const, devOtp: code };
}

export async function storeOwnerOtp(phone: string, code: string): Promise<void> {
  const key = `otp:owner:${digitsOnly(phone)}`;
  const redis = getAuthRedis();
  if (redis) {
    await redis.set(key, code, "EX", TTL_SECONDS);
    return;
  }
  memory.set(key, { code, exp: Date.now() + TTL_SECONDS * 1000 });
}

export async function verifyOwnerOtp(phone: string, code: string, ip: string): Promise<boolean> {
  const digits = digitsOnly(phone);
  if (!(await consumeAuthRateLimit("otp-verify", digits, OTP_VERIFY_MAX, ip))) return false;

  const key = `otp:owner:${digits}`;
  const redis = getAuthRedis();
  if (redis) return (await redis.getdel(key)) === code;

  const saved = memory.get(key);
  memory.delete(key);
  return saved !== undefined && saved.exp > Date.now() && saved.code === code;
}