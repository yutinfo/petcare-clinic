import { z } from "zod";

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const dayHours = z
  .object({ open: hhmm, close: hhmm })
  .strict()
  .refine((d) => d.open < d.close, "เวลาเปิดต้องก่อนเวลาปิด")
  .nullable();

const weeklyHoursSchema = z
  .object(Object.fromEntries(WEEKDAYS.map((d) => [d, dayHours.optional()])) as Record<Weekday, z.ZodOptional<typeof dayHours>>)
  .strict();

/** วันไหนไม่มี key หรือเป็น null = ปิดวันนั้น */
export type WeeklyHours = Partial<Record<Weekday, { open: string; close: string } | null>>;

export type OpenStatus =
  | { open: true; closesAt: string }
  | { open: false; nextOpen: { day: Weekday; time: string } };

/** อ่าน `Branch.openTimeJson` — ค่าที่ผิดรูปแบบคืน null เพื่อไม่ให้หน้าเว็บแสดงเวลาที่เดาเอา */
export function parseWeeklyHours(raw: unknown): WeeklyHours | null {
  const parsed = weeklyHoursSchema.safeParse(raw);
  return parsed.success ? (parsed.data as WeeklyHours) : null;
}

function bangkokClock(now: Date): { day: number; time: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = WEEKDAYS.indexOf(get("weekday").toLowerCase() as Weekday);
  return { day, time: `${get("hour")}:${get("minute")}` };
}

/** สถานะเปิด/ปิดตามเวลาไทย ณ `now` — null เมื่อไม่มีวันไหนเปิดเลย */
export function openStatusAt(hours: WeeklyHours, now: Date): OpenStatus | null {
  const { day, time } = bangkokClock(now);
  const today = hours[WEEKDAYS[day]!];
  if (today && time >= today.open && time < today.close) {
    return { open: true, closesAt: today.close };
  }
  for (let offset = 0; offset <= 7; offset += 1) {
    const key = WEEKDAYS[(day + offset) % 7]!;
    const slot = hours[key];
    if (!slot) continue;
    if (offset === 0 && time >= slot.open) continue;
    return { open: false, nextOpen: { day: key, time: slot.open } };
  }
  return null;
}
