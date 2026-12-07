-- PromptPay QR ระบุยอดบนหน้า POS: เก็บรหัสพร้อมเพย์ที่รับเงินต่อสาขา
-- Branch มี RLS อยู่แล้ว (migration 20260917120001) คอลัมน์ใหม่ไม่ต้องเพิ่ม policy
ALTER TABLE "Branch" ADD COLUMN "promptpay_id" TEXT;

ALTER TABLE "Branch" ADD CONSTRAINT "Branch_promptpay_id_format"
  CHECK ("promptpay_id" IS NULL OR "promptpay_id" ~ '^([0-9]{10}|[0-9]{13}|[0-9]{15})$');
