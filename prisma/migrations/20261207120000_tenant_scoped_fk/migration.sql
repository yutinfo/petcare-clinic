BEGIN;

-- RLS ตรวจ tenant ของแถวที่เขียน ส่วน FK ต้องตรวจ tenant ของระเบียนที่อ้างถึงด้วย
ALTER TABLE "Owner" ADD CONSTRAINT "Owner_tenant_id_id_key" UNIQUE (tenant_id, id);
ALTER TABLE "Pet" ADD CONSTRAINT "Pet_tenant_id_id_key" UNIQUE (tenant_id, id);

ALTER TABLE "ChargeItem"
  ADD CONSTRAINT "ChargeItem_tenant_id_owner_id_fkey"
    FOREIGN KEY (tenant_id, owner_id) REFERENCES "Owner" (tenant_id, id) ON DELETE RESTRICT,
  ADD CONSTRAINT "ChargeItem_tenant_id_pet_id_fkey"
    FOREIGN KEY (tenant_id, pet_id) REFERENCES "Pet" (tenant_id, id) ON DELETE SET NULL (pet_id);

ALTER TABLE "PosSale"
  ADD CONSTRAINT "PosSale_tenant_id_owner_id_fkey"
    FOREIGN KEY (tenant_id, owner_id) REFERENCES "Owner" (tenant_id, id) ON DELETE SET NULL (owner_id);

COMMIT;
