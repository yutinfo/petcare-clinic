-- รหัสกู้คืน MFA (TOTP) แบบใช้ครั้งเดียว ผูกกับ User ระดับแพลตฟอร์ม (ไม่มี tenant_id)
CREATE TABLE "MfaRecoveryCode" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MfaRecoveryCode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MfaRecoveryCode_user_id_idx" ON "MfaRecoveryCode"("user_id");

ALTER TABLE "MfaRecoveryCode"
    ADD CONSTRAINT "MfaRecoveryCode_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON "MfaRecoveryCode" TO app_user;
