import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { Secret, TOTP } from "otpauth";
import { renderSVG } from "uqr";
import { BusinessError } from "@/modules/shared";
import { decryptField, encryptField } from "@/server/crypto/field-crypto";
import { consumeRateLimit } from "./rate-limit";

async function resolveDb(db?: PrismaClient): Promise<PrismaClient> {
  if (db) return db;
  const mod = await import("@/server/db/prisma");
  return mod.prisma;
}

export const TOTP_ISSUER = "PetCare";
export const RECOVERY_CODE_COUNT = 10;
export const MFA_PENDING_COOKIE = "petcare_mfa_pending";

// 32 ตัวอักษร (ตัด 0/o/1/l ที่อ่านสับสนออก) ทำให้ byte & 31 กระจายเท่ากันโดยไม่มี modulo bias
const RECOVERY_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const RECOVERY_CODE_LEN = 8;
const PENDING_TTL_MS = 10 * 60 * 1000;
export const MFA_ATTEMPT_MAX = 5;

// ทุกจุดที่รับรหัส 6 หลักหลังล็อกอินแล้ว (เปิด/ปิด MFA, สร้างรหัสกู้คืนใหม่) นับรวมกัน
// ไม่งั้นคนที่ได้เซสชันไปเดารหัส 10^6 ค่าเพื่อปิด MFA ได้ไม่จำกัด
async function assertMfaAttemptAllowed(userId: string) {
  if (!(await consumeRateLimit(`mfa-verify:${userId}`, MFA_ATTEMPT_MAX))) {
    throw new BusinessError("ลองรหัสบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่", "MFA_RATE_LIMITED");
  }
}

export function createStaffTotp(label: string, secretBase32: string): TOTP {
  return new TOTP({
    issuer: TOTP_ISSUER,
    label,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secretBase32),
  });
}

export function formatSecretForManualEntry(secretBase32: string): string {
  return secretBase32.replace(/(.{4})(?=.)/g, "$1 ");
}

export function generateRecoveryCode(): string {
  const bytes = randomBytes(RECOVERY_CODE_LEN);
  let chars = "";
  for (const byte of bytes) {
    chars += RECOVERY_ALPHABET[byte & 31] ?? "";
  }
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const seen = new Set<string>();
  const codes: string[] = [];
  while (codes.length < count) {
    const code = generateRecoveryCode();
    if (!seen.has(code)) {
      seen.add(code);
      codes.push(code);
    }
  }
  return codes;
}

export function normalizeRecoveryCode(input: string): string {
  return input.trim().toLowerCase().replace(/[\s-]+/g, "");
}

export function isRecoveryCodeFormat(input: string): boolean {
  const normalized = normalizeRecoveryCode(input);
  if (normalized.length !== RECOVERY_CODE_LEN) return false;
  for (const ch of normalized) {
    if (!RECOVERY_ALPHABET.includes(ch)) return false;
  }
  return true;
}

export function hashRecoveryCode(code: string): string {
  // รหัสสุ่มมี entropy 40 บิตต่อรหัส (32^8) + ใช้ได้ครั้งเดียว + จำกัดอัตราที่ staff-login
  // ไม่ผูก pepper กับ AUTH_SECRET เพื่อไม่ให้การหมุนคีย์เซสชันทำรหัสกู้คืนของทุกคนใช้ไม่ได้
  return createHash("sha256").update(normalizeRecoveryCode(code)).digest("hex");
}

function pendingEnvelopeKey(): Buffer {
  const fieldKey = process.env.FIELD_ENCRYPTION_KEY?.trim();
  if (fieldKey) {
    const buf = Buffer.from(fieldKey, "base64");
    if (buf.length === 32 && buf.toString("base64") === fieldKey) return buf;
  }
  const authSecret = process.env.AUTH_SECRET?.trim();
  if (authSecret) {
    return createHash("sha256").update(`mfa-pending:${authSecret}`).digest();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("ต้องตั้ง FIELD_ENCRYPTION_KEY หรือ AUTH_SECRET ใน production");
  }
  return createHash("sha256").update("mfa-pending:dev-only").digest();
}

export function encryptPendingSecret(userId: string, secretBase32: string, now = Date.now()): string {
  const key = pendingEnvelopeKey();
  const iv = randomBytes(12);
  const payload = JSON.stringify({ v: 1, uid: userId, s: secretBase32, exp: now + PENDING_TTL_MS });
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptPendingSecret(userId: string, token: string, now = Date.now()): string | null {
  const [version, ivText, tagText, dataText, extra] = token.split(".");
  if (version !== "v1" || !ivText || !tagText || !dataText || extra !== undefined) return null;
  try {
    const key = pendingEnvelopeKey();
    const iv = Buffer.from(ivText, "base64url");
    const tag = Buffer.from(tagText, "base64url");
    const data = Buffer.from(dataText, "base64url");
    if (
      iv.length !== 12 || iv.toString("base64url") !== ivText ||
      tag.length !== 16 || tag.toString("base64url") !== tagText ||
      data.toString("base64url") !== dataText
    ) {
      return null;
    }
    const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    const json = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(json) as { v?: unknown; uid?: unknown; s?: unknown; exp?: unknown };
    if (
      parsed.v !== 1 ||
      parsed.uid !== userId ||
      typeof parsed.s !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= now
    ) {
      return null;
    }
    return parsed.s;
  } catch {
    return null;
  }
}

export function verifyStaffTotp(label: string, storedSecret: string, token: string): boolean {
  const clean = token.trim();
  if (!/^\d{6}$/.test(clean)) return false;
  const secret = decryptField(storedSecret);
  return createStaffTotp(label, secret).validate({ token: clean, window: 1 }) !== null;
}

export async function getMfaStatus(userId: string, db?: PrismaClient) {
  const client = await resolveDb(db);
  const [user, remainingRecoveryCodes] = await Promise.all([
    client.user.findUnique({
      where: { id: userId },
      select: { email: true, mfaEnabledAt: true },
    }),
    client.mfaRecoveryCode.count({
      where: { userId, usedAt: null },
    }),
  ]);
  return {
    enabled: Boolean(user?.mfaEnabledAt),
    enabledAt: user?.mfaEnabledAt ?? null,
    remainingRecoveryCodes,
    email: user?.email ?? null,
  };
}

export async function beginMfaEnrollment(userId: string, db?: PrismaClient) {
  const client = await resolveDb(db);
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, status: true, mfaEnabledAt: true },
  });
  if (!user || user.status !== "ACTIVE") {
    throw new BusinessError("ไม่พบบัญชีผู้ใช้ที่ใช้งานได้", "USER_NOT_FOUND");
  }
  if (user.mfaEnabledAt) {
    throw new BusinessError("บัญชีนี้เปิดใช้งาน MFA อยู่แล้ว", "MFA_ALREADY_ENABLED");
  }

  const secret = new Secret({ size: 20 });
  const secretBase32 = secret.base32;
  const otpauthUri = createStaffTotp(user.email ?? user.id, secretBase32).toString();
  const qrSvg = renderSVG(otpauthUri, { ecc: "M", border: 2 });
  const encryptedPendingSecret = encryptPendingSecret(user.id, secretBase32);

  return {
    secretBase32,
    formattedSecret: formatSecretForManualEntry(secretBase32),
    otpauthUri,
    qrSvg,
    encryptedPendingSecret,
  };
}

export async function confirmMfaEnrollment(
  userId: string,
  encryptedPendingSecret: string,
  token: string,
  db?: PrismaClient,
) {
  const client = await resolveDb(db);
  const secretBase32 = decryptPendingSecret(userId, encryptedPendingSecret);
  if (!secretBase32) {
    throw new BusinessError("คำขอตั้งค่า MFA หมดอายุหรือไม่ถูกต้อง กรุณาเริ่มใหม่", "MFA_PENDING_INVALID");
  }

  const user = await client.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, status: true, mfaEnabledAt: true },
  });
  if (!user || user.status !== "ACTIVE") {
    throw new BusinessError("ไม่พบบัญชีผู้ใช้ที่ใช้งานได้", "USER_NOT_FOUND");
  }
  if (user.mfaEnabledAt) {
    throw new BusinessError("บัญชีนี้เปิดใช้งาน MFA อยู่แล้ว", "MFA_ALREADY_ENABLED");
  }

  await assertMfaAttemptAllowed(user.id);
  const clean = token.trim();
  if (!/^\d{6}$/.test(clean) || createStaffTotp(user.email ?? user.id, secretBase32).validate({ token: clean, window: 1 }) === null) {
    throw new BusinessError("รหัส 6 หลักไม่ถูกต้อง กรุณาตรวจสอบเวลาบนอุปกรณ์แล้วลองใหม่", "MFA_INVALID_TOKEN");
  }

  const recoveryCodes = generateRecoveryCodes();
  const now = new Date();
  const encryptedSecret = encryptField(secretBase32);

  await client.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: user.id, status: "ACTIVE", mfaEnabledAt: null },
      data: { mfaSecret: encryptedSecret, mfaEnabledAt: now },
    });
    if (updated.count !== 1) {
      throw new BusinessError("บัญชีนี้เปิดใช้งาน MFA อยู่แล้ว", "MFA_ALREADY_ENABLED");
    }
    await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
    await tx.mfaRecoveryCode.createMany({
      data: recoveryCodes.map((code) => ({
        userId: user.id,
        codeHash: hashRecoveryCode(code),
      })),
    });
  });

  return { recoveryCodes, mfaEnabledAt: now };
}

export async function consumeRecoveryCode(
  userId: string,
  code: string,
  db?: PrismaClient,
): Promise<boolean> {
  if (!isRecoveryCodeFormat(code)) return false;
  const client = await resolveDb(db);
  const codeHash = hashRecoveryCode(code);
  // อัปเดตแบบมีเงื่อนไข usedAt: null เพื่อกันการใช้รหัสเดิมพร้อมกันสองคำขอ
  const res = await client.mfaRecoveryCode.updateMany({
    where: { userId, codeHash, usedAt: null },
    data: { usedAt: new Date() },
  });
  return res.count === 1;
}

export async function regenerateRecoveryCodes(
  userId: string,
  token: string,
  db?: PrismaClient,
) {
  const client = await resolveDb(db);
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, status: true, mfaEnabledAt: true, mfaSecret: true },
  });
  if (!user || user.status !== "ACTIVE" || !user.mfaEnabledAt || !user.mfaSecret) {
    throw new BusinessError("บัญชีนี้ยังไม่ได้เปิดใช้งาน MFA", "MFA_NOT_ENABLED");
  }
  await assertMfaAttemptAllowed(user.id);
  if (!verifyStaffTotp(user.email ?? user.id, user.mfaSecret, token)) {
    throw new BusinessError("รหัส 6 หลักไม่ถูกต้อง กรุณาลองใหม่", "MFA_INVALID_TOKEN");
  }

  const recoveryCodes = generateRecoveryCodes();
  await client.$transaction(async (tx) => {
    await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
    await tx.mfaRecoveryCode.createMany({
      data: recoveryCodes.map((code) => ({
        userId: user.id,
        codeHash: hashRecoveryCode(code),
      })),
    });
  });

  return { recoveryCodes };
}

export async function disableMfa(userId: string, token: string, db?: PrismaClient) {
  const client = await resolveDb(db);
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, status: true, mfaEnabledAt: true, mfaSecret: true },
  });
  if (!user || user.status !== "ACTIVE" || !user.mfaEnabledAt || !user.mfaSecret) {
    throw new BusinessError("บัญชีนี้ยังไม่ได้เปิดใช้งาน MFA", "MFA_NOT_ENABLED");
  }

  await assertMfaAttemptAllowed(user.id);
  const clean = token.trim();
  let verified = false;
  if (/^\d{6}$/.test(clean)) {
    verified = verifyStaffTotp(user.email ?? user.id, user.mfaSecret, clean);
  } else if (isRecoveryCodeFormat(clean)) {
    verified = await consumeRecoveryCode(user.id, clean, client);
  }
  if (!verified) {
    throw new BusinessError("รหัสยืนยันไม่ถูกต้อง กรุณาลองใหม่", "MFA_INVALID_TOKEN");
  }

  await client.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { mfaSecret: null, mfaEnabledAt: null },
    });
    await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
  });
}
