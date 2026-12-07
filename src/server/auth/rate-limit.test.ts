import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_IP_MAX,
  OTP_REQUEST_MAX,
  RATE_WINDOW_MS,
  STAFF_LOGIN_MAX,
  authClientIp,
  consumeAuthRateLimit,
  consumeRateLimit,
  resetRateLimitStoreForTests,
} from "./rate-limit";

beforeEach(() => {
  vi.stubEnv("REDIS_URL", undefined);
});
afterEach(() => {
  resetRateLimitStoreForTests();
  vi.unstubAllEnvs();
});

describe("rate limit", () => {
  it("ขอ OTP ได้ไม่เกิน 3 ครั้งต่อ 15 นาทีต่อเบอร์", async () => {
    const key = "otp-req:0811111111";
    const now = 0;
    expect(await consumeRateLimit(key, OTP_REQUEST_MAX, RATE_WINDOW_MS, now)).toBe(true);
    expect(await consumeRateLimit(key, OTP_REQUEST_MAX, RATE_WINDOW_MS, now)).toBe(true);
    expect(await consumeRateLimit(key, OTP_REQUEST_MAX, RATE_WINDOW_MS, now)).toBe(true);
    expect(await consumeRateLimit(key, OTP_REQUEST_MAX, RATE_WINDOW_MS, RATE_WINDOW_MS - 1)).toBe(false);
    expect(await consumeRateLimit(key, OTP_REQUEST_MAX, RATE_WINDOW_MS, RATE_WINDOW_MS)).toBe(true);
  });

  it("ล็อกอินพนักงานไม่เกิน 5 ครั้งต่อ 15 นาทีต่อบัญชี", async () => {
    const email = "nune@demo.local";
    for (let i = 0; i < STAFF_LOGIN_MAX; i += 1) {
      expect(await consumeAuthRateLimit("staff-login", email, STAFF_LOGIN_MAX, `192.0.2.${i + 1}`)).toBe(true);
    }
    expect(await consumeAuthRateLimit("staff-login", email, STAFF_LOGIN_MAX, "192.0.2.6")).toBe(false);
  });

  it("เปลี่ยนเบอร์โทรก็ขอ OTP เกินเพดานของ IP เดิมไม่ได้", async () => {
    const ip = "192.0.2.1";
    const requests = Array.from({ length: AUTH_IP_MAX + 1 }, (_, i) =>
      consumeAuthRateLimit("otp-req", `08123456${String(i).padStart(2, "0")}`, OTP_REQUEST_MAX, ip),
    );
    const granted = (await Promise.all(requests)).filter(Boolean);
    expect(granted).toHaveLength(AUTH_IP_MAX);
    expect(await consumeAuthRateLimit("otp-req", "0812345678", OTP_REQUEST_MAX, "192.0.2.2")).toBe(true);
  });

  it("ไม่รู้ IP จริง (ไม่มี proxy ที่เชื่อถือได้) ไม่รวมทุกคนไว้ในถังเดียว — คนอื่นยังล็อกอินได้", async () => {
    for (let i = 0; i < AUTH_IP_MAX + 5; i += 1) {
      await consumeAuthRateLimit("staff-login", `attacker${i}@x.test`, STAFF_LOGIN_MAX, "unknown");
    }
    expect(await consumeAuthRateLimit("staff-login", "ann@demo.local", STAFF_LOGIN_MAX, "unknown")).toBe(true);
  });

  it("ใช้ IP แรกจาก proxy ที่เชื่อถือได้เท่านั้น", () => {
    const headers = new Headers({ "x-forwarded-for": "192.0.2.1, 192.0.2.2" });
    vi.stubEnv("TRUST_PROXY", "0");
    expect(authClientIp(headers)).toBe("unknown");
    vi.stubEnv("TRUST_PROXY", "1");
    expect(authClientIp(headers)).toBe("192.0.2.1");
    expect(authClientIp(new Headers({ "x-forwarded-for": "invalid, 192.0.2.2" }))).toBe("unknown");
  });

  it("production ที่ไม่มี Redis ปฏิเสธการจำกัดคำขอด้วย Map", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(consumeRateLimit("otp-req:0811111111", OTP_REQUEST_MAX)).rejects.toThrow("REDIS_URL");
  });
});