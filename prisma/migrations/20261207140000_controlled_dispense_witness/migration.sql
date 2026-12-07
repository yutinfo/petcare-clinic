-- SEC-06: จ่ายยาควบคุมตามใบสั่งต้องมีพยานคนละคนกับผู้จ่าย และทะเบียนต้องระบุสัตว์ ผู้สั่ง และพยาน
-- แถวเดิมไม่ถูกแตะ: witness_id ของ Dispense เดิมเป็น null และ ControlledDrugEntry เดิมแก้ไม่ได้อยู่แล้ว
-- (trigger forbid_mutation) ด่านใหม่มีผลเฉพาะรายการที่เกิดหลัง migration นี้
ALTER TABLE "Dispense" ADD COLUMN "witness_id" UUID;

-- ⚠ ชื่อ trigger ยังเป็น trg_log_controlled_drug เพื่อรักษาลำดับหลัง trg_apply_stock_movement
--   (ดูหมายเหตุใน 20260917120001_rls_and_constraints ข้อ 9)
CREATE OR REPLACE FUNCTION log_controlled_drug() RETURNS trigger AS $$
DECLARE
  is_controlled boolean;
  balance numeric(14,4);
  d_witness uuid;
  rx_prescriber uuid;
  rx_pet uuid;
BEGIN
  SELECT p.is_controlled INTO is_controlled
  FROM "Product" p WHERE p.id = NEW.product_id;

  IF NOT COALESCE(is_controlled, false) THEN
    RETURN NEW;
  END IF;

  IF NEW.dispense_id IS NOT NULL THEN
    SELECT d.witness_id, rx.prescriber_id, rx.pet_id
      INTO d_witness, rx_prescriber, rx_pet
    FROM "Dispense" d
    LEFT JOIN "Prescription" rx ON rx.id = d.prescription_id
    WHERE d.id = NEW.dispense_id;
  END IF;

  -- ด่านสุดท้ายถ้าโค้ดชั้นแอปพลาด: จ่ายยาควบคุมตามใบสั่งโดยไม่มีพยาน หรือพยานคือผู้จ่ายเอง
  IF NEW.type = 'DISPENSE' AND NEW.ref_type = 'PRESCRIPTION'
     AND (d_witness IS NULL OR d_witness = NEW.performed_by_id) THEN
    RAISE EXCEPTION 'controlled drug dispense % needs a witness other than the dispenser', NEW.dispense_id
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT COALESCE(SUM(qty_base), 0) INTO balance
  FROM "StockOnHand"
  WHERE tenant_id = NEW.tenant_id AND branch_id = NEW.branch_id
    AND product_id = NEW.product_id;

  INSERT INTO "ControlledDrugEntry"
    (id, tenant_id, branch_id, product_id, movement_id, qty_base,
     balance_after_base, pet_id, prescriber_id, performed_by_id, witness_id, occurred_at)
  VALUES
    (gen_random_uuid(), NEW.tenant_id, NEW.branch_id, NEW.product_id, NEW.id,
     NEW.qty_base, balance, rx_pet, rx_prescriber, NEW.performed_by_id, d_witness, NEW.occurred_at);

  RETURN NEW;
END $$ LANGUAGE plpgsql;
