import { isIP } from "node:net";
import { getAuthRedis } from "./redis";

const memory = new Map<string, { count: number; resetAt: number }>();
export const OTP_REQUEST_MAX = 3;
export const OTP_VERIFY_MAX = 5;
export const STAFF_LOGIN_MAX = 5;
export const AUTH_IP_MAX = 30;
export const RATE_WINDOW_MS = 15 * 60 * 1000;

const INCREMENT_WITH_TTL = `
  local count = redis.call('INCR', KEYS[1])
  if redis.call('PTTL', KEYS[1]) == -1 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
  end
  return count
`;

export function resetRateLimitStoreForTests() {
  memory.clear();
}

export function authClientIp(headers: Headers): string {
  if (process.env.TRUST_PROXY !== "1") return "unknown";
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip && isIP(ip) ? ip : "unknown";
}

/** คืน true ถ้ายังไม่เกินเพดาน แล้วเพิ่มตัวนับ */
export async function consumeRateLimit(
  key: string,
  max: number,
  windowMs = RATE_WINDOW_MS,
  now = Date.now(),
): Promise<boolean> {
  const redis = getAuthRedis();
  if (redis) {
    const count = await redis.eval(INCREMENT_WITH_TTL, 1, `rl:${key}`, windowMs);
    return typeof count === "number" && count <= max;
  }
  const current = memory.get(key);
  const bucket = current && current.resetAt > now ? current : { count: 0, resetAt: now + windowMs };
  bucket.count += 1;
  memory.set(key, bucket);
  return bucket.count <= max;
}

export async function consumeAuthRateLimit(
  scope: "staff-login" | "otp-req" | "otp-verify",
  identity: string,
  max: number,
  ip: string,
): Promise<boolean> {
  // ไม่รู้ IP จริง = ทุกคนได้ค่าเดียวกัน ถ้านับรวม คนเดียวยิง 30 ครั้งก็ปิดล็อกอินทั้งคลินิก
  if (ip !== "unknown" && !(await consumeRateLimit(`auth-ip:${scope}:${ip}`, AUTH_IP_MAX))) return false;
  return consumeRateLimit(`${scope}:${identity}`, max);
}
