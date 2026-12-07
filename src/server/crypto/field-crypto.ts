import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

let warnedMissingKey = false;

function encryptionKey(): Buffer | null {
  const value = process.env.FIELD_ENCRYPTION_KEY?.trim();
  if (!value) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ต้องตั้ง FIELD_ENCRYPTION_KEY ใน production");
    }
    if (!warnedMissingKey) {
      warnedMissingKey = true;
      console.warn("ไม่ได้ตั้ง FIELD_ENCRYPTION_KEY ข้อมูลอ่อนไหวจะไม่ถูกเข้ารหัสใน dev/test");
    }
    return null;
  }

  const key = Buffer.from(value, "base64");
  if (key.length !== 32 || key.toString("base64") !== value) {
    throw new Error("FIELD_ENCRYPTION_KEY ต้องเป็นคีย์ 32 ไบต์แบบ base64");
  }
  return key;
}

export function encryptField(value: string): string {
  const key = encryptionKey();
  if (!key) return value;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), ciphertext.toString("base64")].join(":");
}

export function decryptField(value: string): string {
  const key = encryptionKey();
  if (/^[A-Z2-7]+=*$/i.test(value)) return value;
  if (!key) throw new Error("ต้องตั้ง FIELD_ENCRYPTION_KEY เพื่อถอดรหัสข้อมูล");

  const [version, ivText, tagText, dataText, extra] = value.split(":");
  if (version !== "v1" || !ivText || !tagText || dataText === undefined || extra !== undefined) {
    throw new Error("รูปแบบข้อมูลที่เข้ารหัสไม่ถูกต้อง");
  }

  const iv = Buffer.from(ivText, "base64");
  const tag = Buffer.from(tagText, "base64");
  const data = Buffer.from(dataText, "base64");
  if (
    iv.length !== 12 || iv.toString("base64") !== ivText ||
    tag.length !== 16 || tag.toString("base64") !== tagText ||
    data.toString("base64") !== dataText
  ) {
    throw new Error("รูปแบบข้อมูลที่เข้ารหัสไม่ถูกต้อง");
  }

  const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
