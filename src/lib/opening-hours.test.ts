import { describe, expect, it } from "vitest";
import { openStatusAt, parseWeeklyHours } from "./opening-hours";

const WEEK = {
  mon: { open: "09:00", close: "20:00" },
  tue: { open: "09:00", close: "20:00" },
  wed: null,
  thu: { open: "09:00", close: "20:00" },
  fri: { open: "09:00", close: "20:00" },
  sat: { open: "10:00", close: "18:00" },
  sun: { open: "10:00", close: "18:00" },
};

// 2026-12-07 เป็นวันจันทร์ เวลาไทย = UTC+7
const bangkok = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

describe("parseWeeklyHours", () => {
  it("รับรูปแบบวันละช่วงเวลา และวันที่ปิดเป็น null", () => {
    expect(parseWeeklyHours(WEEK)).toEqual(WEEK);
  });

  it.each([
    null,
    "09:00-20:00",
    { mon: { open: "9:00", close: "20:00" } },
    { mon: { open: "20:00", close: "09:00" } },
    { mon: { open: "09:00", close: "24:30" } },
    { holiday: { open: "09:00", close: "20:00" } },
  ])("ค่าที่อ่านไม่ได้คืน null แทนการเดาเวลา (%j)", (raw) => {
    expect(parseWeeklyHours(raw)).toBeNull();
  });
});

describe("openStatusAt", () => {
  it("ระหว่างเวลาทำการบอกว่าเปิดและเวลาปิดวันนี้", () => {
    expect(openStatusAt(WEEK, bangkok("2026-12-07", "19:59"))).toEqual({ open: true, closesAt: "20:00" });
  });

  it("ถึงเวลาปิดพอดีถือว่าปิดแล้ว และบอกเวลาเปิดวันถัดไปที่เปิด", () => {
    expect(openStatusAt(WEEK, bangkok("2026-12-07", "20:00"))).toEqual({
      open: false,
      nextOpen: { day: "tue", time: "09:00" },
    });
  });

  it("ก่อนเปิดของวันนี้บอกเวลาเปิดวันนี้", () => {
    expect(openStatusAt(WEEK, bangkok("2026-12-07", "08:30"))).toEqual({
      open: false,
      nextOpen: { day: "mon", time: "09:00" },
    });
  });

  it("ข้ามวันที่ปิดไปหาวันถัดไปที่เปิด", () => {
    // อังคารหลังปิด → พุธปิดทั้งวัน → พฤหัส
    expect(openStatusAt(WEEK, bangkok("2026-12-08", "21:00"))).toEqual({
      open: false,
      nextOpen: { day: "thu", time: "09:00" },
    });
  });

  it("ใช้เวลาไทยแม้เครื่องเซิร์ฟเวอร์อยู่ UTC: 02:30 UTC วันจันทร์ = 09:30 ไทย", () => {
    expect(openStatusAt(WEEK, new Date("2026-12-07T02:30:00Z"))).toEqual({ open: true, closesAt: "20:00" });
  });

  it("เปิดสัปดาห์ละวันและเลยเวลาปิดแล้ว นัดครั้งถัดไปคือวันเดิมสัปดาห์หน้า", () => {
    expect(openStatusAt({ mon: { open: "09:00", close: "12:00" } }, bangkok("2026-12-07", "13:00"))).toEqual({
      open: false,
      nextOpen: { day: "mon", time: "09:00" },
    });
  });

  it("ไม่มีวันไหนเปิดเลยคืน null", () => {
    expect(openStatusAt({ mon: null }, bangkok("2026-12-07", "10:00"))).toBeNull();
  });
});
