import IORedis from "ioredis";

let redis: IORedis | undefined;

export function getAuthRedis(): IORedis | null {
  const url = process.env.REDIS_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ต้องตั้ง REDIS_URL สำหรับ rate limit และ OTP ใน production");
    }
    return null;
  }

  redis ??= new IORedis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    autoResendUnfulfilledCommands: false,
  });
  return redis;
}
