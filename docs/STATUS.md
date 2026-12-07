# STATUS — สถานะงานปัจจุบันและคิวงานถัดไป

> **ไฟล์นี้คือบันทึกส่งต่องาน** สำหรับคน และสำหรับ AI agent ทุกตัว
> **ทุกคน/ทุก agent ที่ทำงานเสร็จหนึ่งชิ้น ต้องอัปเดตไฟล์นี้ก่อนจบงาน**
> อ่านคู่กับ [AGENTS.md](../AGENTS.md) ซึ่งเป็นกติกาที่ไม่เปลี่ยนบ่อย
> ส่วนไฟล์นี้คือสิ่งที่เปลี่ยนทุกวัน

**อัปเดตล่าสุด:** 2026-12-07 (ปิด SEC-06 จ่ายยาควบคุมต้องมีพยาน · เพิ่มหน้าลงทะเบียน MFA และรหัสกู้คืน)
**เฟสปัจจุบัน:** เฟส 1 MVP ใช้งานได้ในคลินิกตัวอย่าง + เฟส 2 แกนฝากเลี้ยง/กรูมมิ่ง/ภาษีออกบิล
**สถานะ:** UI แบบแน่นเต็มจอ ฟอร์มสร้าง/แก้อยู่ในกล่องโต้ตอบ · Next 16 / Prisma 7 / TS 6 · ปิด SEC-01–15, 17 (เหลือ SEC-16) · ใบงาน 07 ตรวจวัคซีนและรับฝากบน PostgreSQL กับ Chromium แล้ว · ใบงาน 05 ตรวจสิทธิ์และ migration บน PostgreSQL 16 แล้ว · ใบลดหนี้คืนสินค้าเข้าสต็อกและคืนเงินสดได้ · ปิด UI-01–08 · Q5 LINE ยังไม่ทำ · Q6 VAT สินค้ายังรอผู้ทำบัญชี

**AI ตัวถัดไปเริ่มยังไง:** `git pull` → คัดลอก `.env.example` เป็น `.env` → `docker compose up -d` → `npx prisma migrate deploy` → `npx prisma db seed` → `npm run dev` → เปิด http://localhost:3000
บัญชีทดลอง (รหัส `demo1234` ทั้งหมด):
- `nune@demo.local` เจ้าหน้าที่ต้อนรับ — รับสัตว์ / คิว / POS
- `ek@demo.local` สัตวแพทย์ — SOAP ลงนาม / สั่งยา
- `jo@demo.local` คลังยา — จ่ายยา FEFO / รับของเข้า
- พอร์ทัลเจ้าของ: เบอร์ `0812345678` แล้วกดขอ OTP

---

## 1. ทำเสร็จแล้ว

### 2026-12-07 — e2e: กันเคสกดปุ่มก่อน hydrate

- `e2e/reception.ts` `openNewClientForm()` กด "สร้างลูกค้าใหม่" ซ้ำจนช่อง "ชื่อเจ้าของ" ขึ้น ใช้แทนการคลิกตรงใน `walk-in`, `credit-and-ui`, `controlled-dispense`
- พิสูจน์ด้วยเทสชั่วคราวที่ลด CPU 6 เท่า (CDP `Emulation.setCPUThrottlingRate`): คลิกตรงล้ม 2/2 · ผ่าน helper ผ่าน 2/2 (ลบเทสชั่วคราวแล้ว) · e2e ทั้งชุด 10/10

### 2026-12-07 — เอกสารปิดรอบ: คู่มือ MFA และภาพหน้าจอชุดใหม่

- คู่มือหัวข้อ 1 เพิ่ม "เปิดใช้ MFA" (สแกน QR / พิมพ์รหัสลับ, รหัสกู้คืนแสดงครั้งเดียว, สร้างใหม่, เปลี่ยนโทรศัพท์) + ภาพ `15-account-security.png`
- ถ่ายภาพคู่มือใหม่ทั้งชุดจาก DB `petcare_manual` (migrate ถึง MFA แล้ว) เพราะแถบข้างมีลิงก์ "ความปลอดภัยบัญชี" เพิ่ม · `scripts/manual-screenshots.ts` ถ่ายขั้นตั้งค่า MFA แล้วกดยกเลิก (บัญชีไม่ถูกเปิด MFA — ตรวจใน DB แล้ว)
- README เพิ่มลิงก์ MFA และคำสั่งล้างตัวนับ rate limit ก่อนรัน e2e ซ้ำ
- รันจริง: tsc 0 · eslint 0 · unit 118/118 · e2e 10/10 (รอบก่อนหน้า `walk-in.spec.ts` ล้ม 1 ครั้งตอนเครื่องโหลดหนัก: กด "สร้างลูกค้าใหม่" ก่อนหน้า hydrate ฟอร์มจึงไม่เปิด — แก้แล้วด้วย `openNewClientForm` ใน `e2e/reception.ts` ดูหัวข้อถัดไป)

### 2026-12-07 — ลงทะเบียน MFA (TOTP) และรหัสกู้คืน

- **สคีมา + migration** `20261207150000_mfa_recovery_codes`: ตาราง `MfaRecoveryCode` (ระดับแพลตฟอร์มเหมือน `User` ไม่มี `tenant_id`) FK cascade + `GRANT` ให้ `app_user`
- **โมดูล** `src/server/auth/mfa.ts`: QR เป็น SVG สร้างฝั่งเซิร์ฟเวอร์ด้วย `uqr` + รหัสลับให้พิมพ์เองเผื่อสแกนไม่ได้ · secret ระหว่างลงทะเบียนเข้ารหัส AES-256-GCM ผูก `userId` อายุ 10 นาทีในคุกกี้ `httpOnly` (ยังไม่เขียน DB จนยืนยันรหัสถูก) · รหัสกู้คืน 10 ตัว `xxxx-xxxx` (40 บิต) เก็บเฉพาะ SHA-256 ใช้ครั้งเดียวด้วย `updateMany … usedAt: null` กันใช้ซ้ำพร้อมกัน · สร้างใหม่ได้ (ชุดเก่าใช้ไม่ได้ทันที) · เปิด/ปิด/สร้างรหัสใหม่ลองรหัสได้ 5 ครั้ง/15 นาทีต่อผู้ใช้ (`MFA_RATE_LIMITED`) กันคนที่ได้เซสชันไปเดารหัสเพื่อปิด MFA
- **ล็อกอิน** `config.ts` ช่อง `totp` รับทั้ง TOTP 6 หลักและรหัสกู้คืน และเขียน `AuditLog` `mfa.recovery_code_used` · `login-form.tsx` ช่องกรอกรับตัวอักษรได้
- **หน้า** `/[branch]/account/security` (ลิงก์ "ความปลอดภัยบัญชี" ในแถบข้าง) แสดงรหัสกู้คืนครั้งเดียวพร้อมดาวน์โหลด `.txt` · AuditLog `mfa.enabled` / `mfa.disabled` / `mfa.recovery_codes_regenerated`
- **เทส** unit `mfa.test.ts` · int `mfa.int.test.ts` 2 เคส (วงจรครบ + ใช้รหัสกู้คืนพร้อมกันได้ครั้งเดียว, เดาเกิน 5 ครั้งถูกปฏิเสธแม้รหัสถูก — ปิด rate limit แล้วเคสนี้ล้ม) · e2e `e2e/mfa.spec.ts`
- รันจริง: tsc 0 · eslint 0 · unit 112/112 · int 72/72 · build ผ่าน · e2e 9/9 (รอบแรก controlled-dispense หมดเวลาเพราะ dev server เพิ่งเปิดและ build รันพร้อมกัน รันซ้ำทั้งชุดผ่าน)
- หลังดึงงานนี้ต้อง `npx prisma migrate deploy` + `npx prisma generate` และรีสตาร์ต dev server

### 2026-12-07 — SEC-06 จ่ายยาควบคุมต้องมีพยานและผู้สั่งที่มีใบอนุญาต

ผู้ใช้อนุมัติแก้สคีมาผ่านผู้คุมงาน
- **migration** `20261207140000_controlled_dispense_witness`: `Dispense.witness_id` (nullable — แถวเดิมไม่ถูกแตะ) และเขียน `log_controlled_drug()` ใหม่ ให้ทะเบียนยาควบคุมเติม `pet_id` `prescriber_id` `witness_id` จาก Dispense→Prescription และปฏิเสธการตัดสต็อกยาควบคุมแบบ `DISPENSE` + `ref_type = 'PRESCRIPTION'` ที่ไม่มีพยานหรือพยานเป็นผู้จ่ายเอง (ด่านสุดท้ายถ้าข้ามชั้นแอป) ทะเบียนเดิมแก้ไม่ได้อยู่แล้ว ด่านจึงมีผลเฉพาะรายการใหม่
- **แอป** `modules/pharmacy/controlled-witness.ts` `verifyControlledDispense()`: ผู้สั่งต้องมี `Membership.licenseNo` · ต้องมีพยาน · พยานคนละคนกับผู้จ่าย · พยาน ACTIVE อยู่สาขาเดียวกัน ยืนยันด้วยรหัสผ่านของตัวเอง (bcrypt) · เดาได้ 5 ครั้ง/15 นาทีต่อพยาน · error มี code ให้แปลได้ (`CONTROLLED_*`)
- **หน้าห้องยา** แถวยาควบคุมมีป้าย "ยาควบคุม" ปุ่มเปิดกล่องเลือกพยาน (ไม่มีชื่อผู้จ่ายในรายการ) และช่องรหัสผ่านพยาน (`autocomplete=off` ล้างทุกครั้งที่กด)
- **เทส** int `controlled-dispense.int.test.ts` 8 เคส (ผ่าน, ไม่มีพยาน, พยานคนเดียวกัน, รหัสผิด/คนสาขาอื่น/ถูกระงับ, เดาเกิน 5 ครั้ง, ผู้สั่งไม่มีใบอนุญาต, trigger ปฏิเสธเมื่อข้ามแอป, ยาทั่วไปเหมือนเดิม) ปิดด่านแล้วล้ม 6/8 · e2e `controlled-dispense.spec.ts` รหัสพยานผิดไม่จ่าย รหัสถูกจ่ายและออกฉลาก · ตรวจแถวทะเบียนจริงใน DB ได้ชื่อผู้สั่ง พยาน ผู้จ่ายครบ
- หลังดึงงานนี้ต้อง `npx prisma migrate deploy` + `npx prisma generate` และรีสตาร์ต dev server (client เก่าในหน่วยความจำไม่รู้จัก `witnessId`)

### 2026-12-07 — README และคู่มือการใช้งานภาษาไทยพร้อมภาพหน้าจอ

- `README.md` อัปเดตสแต็กเป็น Next 16 / React 19 / TS 6 / Prisma 7 เพิ่มขั้นตอนเริ่มบนเครื่อง (รวม `prisma generate`) คำสั่งตรวจก่อนส่งงาน และลิงก์คู่มือ
- `docs/manual/README.md` คู่มือตามบทบาท: เริ่มต้น ต้อนรับ ห้องตรวจ วัคซีน ห้องยาและคลัง การเงิน ฝากเลี้ยงและกรูมมิ่ง พอร์ทัล หน้าแรก ทุกปุ่มที่อ้างถึงตรวจกับหน้าจอและข้อความใน `th.json` แล้ว
- `scripts/manual-screenshots.ts` ถ่ายภาพ 14 หน้าด้วย Playwright (ซ่อนปุ่ม next dev) `--with-cases` เปิดเคสตัวอย่าง 3 เคส ใช้กับฐานข้อมูลสำหรับคู่มือเท่านั้น ภาพชุดนี้ถ่ายจากฐาน `petcare_manual` ที่ migrate + seed ใหม่ จึงไม่มีข้อมูลที่ e2e สร้างไว้
- ภาพหน้าแรก (`img/00-landing.png`) ถ่ายจาก DB `petcare_manual` หลังได้ภาพประกอบ (2026-12-07)

### dependabot 2026-12-07

ทดสอบบนเครื่องโดย merge เข้ากับ main: #3 @types/node 26 และ #6 @types/bcryptjs 3 ผ่านครบ (tsc, eslint, unit 106, int 62, build) · #5 TypeScript 7 ทำ ESLint พังเพราะ typescript-eslint ยังไม่รองรับ TS 7.0 · #4 ESLint 10 lint ผ่าน แต่ plugin ใน eslint-config-next ยังประกาศ peer แค่ ESLint 9 — #4 merge แล้ว (f9cd305) หลังผู้ใช้อนุมัติ ตรวจซ้ำบน main: rule จาก react-hooks/jsx-a11y/@next ทำงานเหมือน ESLint 9, tsc/unit 118/int 72/build ผ่าน · #5 ยังค้าง

### 2026-12-07 — หน้าแรกสาธารณะของคลินิก (`/`)

ผู้ที่ยังไม่ล็อกอินเห็นหน้าเดียวที่สร้างจากข้อมูลจริงของคลินิก (tenant จาก host) เจ้าหน้าที่และเจ้าของสัตว์ที่ล็อกอินแล้วยัง redirect เหมือนเดิม สเปกอยู่ที่ `.team/landing/00-spec.md` · หัวหน้าทำชั้นข้อมูลและตรวจ agy ทำหน้า Codex ทำภาพ

- **ข้อมูล** `server/storefront-query.ts` `loadStorefront()` อ่านผ่าน `withTenant` เลือกฟิลด์ทีละตัว: บริการที่เปิดใช้ สินค้าเฉพาะ FOOD/RETAIL/SUPPLEMENT ที่ไม่ใช่ยาควบคุมและไม่ต้องใช้ใบสั่ง ห้องฝากเลี้ยงนับตามโซนและขนาด สาขาพร้อมที่อยู่และเวลาเปิด · `server/public-storefront.ts` หา tenant จาก host (ต้อง ACTIVE หรือ TRIAL)
- **เวลาเปิด** `lib/opening-hours.ts` ตรวจ `Branch.openTimeJson` ด้วย zod (HH:MM, เปิด < ปิด ไม่งั้นได้ null) และคำนวณ "เปิดอยู่/ปิดแล้ว เปิดอีกครั้ง…" ตามเวลาไทย
- **หน้า** `components/landing/`: หัวเว็บ · hero พร้อมสถานะเปิดและแถบตัวเลขจริง (ค่าตรวจเริ่มต้น จำนวนห้องฝาก บริการที่จองออนไลน์ได้) · กระดานราคาแบบเส้นประจากแคตตาล็อก · ฝากเลี้ยง อาบน้ำตัดขน วัคซีน · สินค้า · ขั้นตอนมาครั้งแรก · ติดต่อพร้อมตารางเวลา · ไม่มีตัวเลขหรือข้อความโปรโมตที่ไม่มาจากข้อมูล
- **seed** สาขาตัวอย่างได้ที่อยู่ เบอร์ เวลาเปิด (เฉพาะเมื่อยังว่าง) เพิ่มบริการวัคซีน แล็บ อัลตราซาวด์ กรูมแมว และสินค้าอาหารเปียก ทราย สายจูง น้ำมันปลา
- **โทเคน** `--color-paper` `--color-frame` ใน `globals.css`
- **เทส** unit `opening-hours.test.ts` (14) `landing/format.test.ts` (5) · int `storefront-query.int.test.ts` ยืนยันว่าไม่หลุดยา วัคซีน หรือสินค้าคลินิกอื่น · e2e `landing.spec.ts`
- **ภาพประกอบ** `public/landing/{hero,vaccine,boarding,grooming,shop}.webp` โดย Codex (ImageGen) ลายเส้นแบนพาเลตต์เดียวกับหน้าเว็บ พื้น `#e6f2ef` ไม่มีตัวหนังสือ ไฟล์ 6–26 KB · ต้นฉบับ PNG + contact sheet อยู่ `.team/landing/art/` (ไม่เข้า git)
- **แก้บั๊ก** `isStaffAppPath` มอง `/landing/*.webp` เป็นสาขาแล้วเด้งไปหน้าล็อกอิน ภาพจึงไม่ขึ้นสำหรับคนที่ยังไม่ล็อกอิน · เพิ่ม `landing` ใน `PUBLIC_FIRST` + unit test · e2e `landing.spec.ts` เพิ่มเคสตรวจทุก `<img>` โหลดได้ (`naturalWidth > 0` ไม่มี 4xx) ซึ่งจับบั๊กนี้ได้
- รันจริงหลัง rebase บน #11: tsc 0 · eslint 0 · unit 118/118 · int 72/72 · build ผ่าน · e2e 10/10
- **ระวัง** ชุด e2e ล็อกอิน `nune@demo.local` 5 ครั้งพอดีกับเพดาน `staff-login` 5 ครั้ง/15 นาที ถ้ามีคนล็อกอินบัญชีนี้บนเครื่องเดียวกัน (Redis ร่วมกัน) ระหว่างรัน เคสท้าย ๆ จะเด้งเป็นรหัสผิด ล้าง `rl:*` ก่อนรันทุกครั้ง

ตรวจที่ 1440 และ 390px ไม่ล้นแนวนอน · รันจริง: tsc 0 error, eslint 0, unit 106/106, int 62/62, build ผ่าน, e2e 7/7

### 2026-12-07 — ปรับ UI ทั้งระบบ: แน่น เต็มจอ ใช้งานจริง

ทำ 3 ส่วนขนานกัน: หัวหน้าทำรากฐานและหน้าหลัก/ฝากเลี้ยง/สัตว์/วัคซีน/ห้องตรวจ · agy รอบ UI-A ทำหน้าร้าน/คิว/นัด/ลูกค้า/กรูมมิ่ง · agy รอบ UI-B ทำ POS/การเงิน/คลัง/ห้องยา (รับต่อจาก Codex ที่โควตาหมด) กติกาอยู่ที่ `.team/ui/00-design-spec.md`

- **รากฐาน** `globals.css` เพิ่ม `.data-table` (หัวตารางติดบน แถว ~40px ตัวเลข `.num` ชิดขวาและไม่ตัดบรรทัด) `dialog.clinic-dialog` และ `.touch-target` (สูง 44px เฉพาะจอสัมผัส) · ปุ่ม/ช่องกรอกสูง 40px บนจอใหญ่ · `components/ui/dialog.tsx` ใหม่: `Dialog` บน `<dialog>` native และ `ConfirmProvider`/`useConfirm()` แทน `window.confirm` (ลบ `askToProceed` แล้ว) · `components/staff/ui.tsx` เพิ่ม `PageHeader`, `Panel`, `StatTile`, `TableShell`, `Toolbar`
- **โครงหน้า** `staff-shell.tsx` เขียนใหม่: แถบเมนูซ้าย 224px จัดกลุ่ม (หน้าร้าน/รักษาและยา/การเงิน/บริการ) ย่อเหลือไอคอน 64px ได้ (จำใน localStorage) · หัวหน้า 48px มีช่องค้นลูกค้าทั้งระบบ · เนื้อหาเต็มความกว้าง · มือถือมีแถบล่าง
- **หน้า** ทุกหน้าใช้ `PageHeader` + ตาราง/การ์ดแน่น ฟอร์มสร้างและแก้ (ลูกค้าใหม่ นัด คิวกรูมมิ่ง รับสินค้าเข้า เปิด/ปิดกะ บันทึกวัคซีน ใบลดหนี้) เปิดในกล่องโต้ตอบ หน้าการเงินแสดงบิลที่ลดยอดได้เป็นตาราง กด "ลดยอด" ที่แถวเพื่อเปิดฟอร์มใบลดหนี้
- **บั๊กที่เจอระหว่างตรวจ** `useConfirm` ที่ถูกเรียกใน `startTransition(async …)` ค้างตลอด (React รวม state ของกล่องยืนยันเข้า transition ที่รอคำตอบจากกล่องเอง) แก้ที่ `ConfirmProvider` ด้วย `queueMicrotask` ครอบคลุมผู้เรียกทั้ง 8 จุด เทส e2e ใบลดหนี้ล้มก่อนแก้และผ่านหลังแก้
- e2e ที่ปรับ: `credit-and-ui.spec.ts` เปิดกล่องใบลดหนี้จากแถว, กดยืนยันในกล่องแทน `page.once("dialog")`, เทียบสีกับตัวแปรธีม (`--color-stone-500`) แทนค่า rgb/oklch ตายตัว เพราะ Tailwind 4.3 คืนค่าเป็น `lab()`, คำอธิบายเมนูตรวจจาก `title` ของลิงก์

ตรวจในเบราว์เซอร์ที่ 1440, 1024 และ 375px ทุกหน้า ไม่มีหน้าที่ล้นแนวนอน

### 2026-12-07 — อัปเกรดสแต็ก ปิดช่องโหว่ และฟีเจอร์ใหม่

- **อัปเกรด** Next 15.5 → 16.5 (`middleware.ts` → `src/proxy.ts`), React 19.3, Prisma 6.19 → 7.10 (`prisma.config.ts` + `createPrismaClient` แบบ adapter-pg), TypeScript 5.9 → 6.0, Zod 4.6, Tailwind 4.3, Vitest 3 → 5 (config เป็น `.mts`), ESLint 9.39 + React Compiler lint, BullMQ 5 → 6 (`upsertJobScheduler`), Auth.js beta.32 — รายละเอียดกับดักอยู่ที่ AGENTS.md "ข้อควรรู้หลังอัปเกรด ธ.ค. 2026"
- **ความปลอดภัย** (รายงานตรวจ `.codex-runs/20261207-145917-2086.last.md`, SEC-01–17): ปิด SEC-01–05, 07, 09, 10, 12, 13 (ใบงาน 04/05/07 ด้านล่าง) และ SEC-08 `lib/action-input.ts` ตรวจ input ของ server action ด้วย zod ใน POS/คลัง/การเงิน · SEC-11 `lib/csv.ts` กันสูตรใน CSV · SEC-14 proxy อ่านคุกกี้ `__Secure-` ตรงกับ Auth.js · SEC-15 CSP แบบ nonce ใน `proxy.ts` + HSTS/headers ใน `next.config.ts` · SEC-17 CI ตั้ง `permissions`, pin Actions ด้วย SHA, `npm audit`, `dependabot.yml`
- **เพิ่มหลังตรวจ** rate limit ตาม IP ข้ามเมื่อหา IP ไม่ได้ (เดิมทุกคำขอที่ไม่มี IP ใช้ถังเดียวกัน ล็อกทั้งระบบได้) — เทสล้มก่อนแก้ · `lib/safe-return-path.ts` กัน open redirect ที่ `from` ของหน้า login · ข้อความ error ใน `billing/charge.ts`/`pos.ts` เป็นไทยพร้อมรหัส · หน้าไม่มีสิทธิ์ไม่โชว์บัญชีเดโมแล้ว
- **ฟีเจอร์ใหม่** (จากการค้นของ agy `.team/research-agy.md`): รายงานภาษีขายรายเดือน + CSV (`reporting/sales-tax.ts`, หน้า `billing/tax-report`) · หน้าแจ้งเตือนคลัง ของใกล้หมด/ใกล้หมดอายุ (`inventory/alerts`) · QR พร้อมเพย์ระบุยอดบน POS (`lib/promptpay.ts`) อ่านจาก `Branch.promptPayId` (migration `20261207130000_branch_promptpay`, ยังไม่มีหน้าตั้งค่า ต้องตั้งในฐานข้อมูลหรือ seed) · วัคซีน/ใบรับรอง/ตรวจวัคซีนก่อนรับฝาก (ใบงาน 07)

**ผลตรวจรอบสุดท้าย (รันจริงบนเครื่อง 2026-12-07):** `npx tsc --noEmit` exit 0 · `npx eslint .` exit 0 · `npx vitest run` 87/87 (22 ไฟล์) · `npx vitest run --config vitest.int.config.mts` 60/60 (20 ไฟล์ Testcontainers PostgreSQL) · `npm run build` exit 0 · `E2E_PORT=3010 npx playwright test` 6/6

> e2e ล็อกอินบ่อยจะชนเพดาน `staff-login` 5 ครั้ง/15 นาที/บัญชี (นับทั้งที่สำเร็จ) ถ้ารันซ้ำหลายรอบให้ล้างคีย์ `rl:*` ใน Redis เดโมก่อน

### 2026-12-07 — บันทึกวัคซีน ใบรับรอง และตรวจวัคซีนก่อนรับฝาก

- `clinical/vaccination.ts` และ `inventory/fefo.ts` บันทึกวัคซีนพร้อมตัดล็อตและตั้งค่าใช้จ่ายในทรานแซกชันเดียว ใช้ `clinical:sign` บันทึกและออกใบรับรอง ใช้ `patient:read` ดูประวัติ ใบรับรอง และนัดที่ต้องติดตามตามสิทธิ์สาขา
- โปรไฟล์สัตว์เพิ่มแบบฟอร์มวัคซีนและใบรับรอง HTML ป้ายไทยคู่ภาษาอังกฤษ หน้า `vaccines` มีตัวกรอง 7 วัน 30 วัน และเลยกำหนด ใบรับรองจองเลข `VC` เมื่อกดออกเอกสาร
- **SEC-10** `boarding/stays.ts` ตรวจประวัติจากฐานข้อมูลในวันเช็คอิน บันทึกเหตุผลยกเว้นเมื่อผู้มีสิทธิ์ `boarding:waive_vaccine` รับฝากสัตว์ที่ไม่มีวัคซีนที่ยังใช้ได้ `prisma/seed-demo.ts` เพิ่มประวัติวัคซีนให้ข้าวปุ้นและล็อตวัคซีนตัวอย่าง ให้รัน `npx prisma db seed` ซ้ำในฐานเดโมเมื่อต้องการข้อมูลชุดนี้

`npx.cmd tsc --noEmit` และ `npx.cmd eslint .` exit 0, `npx.cmd vitest run` ผ่าน 87 เคสจาก 22 ไฟล์ ชุด `vitest.int.config.mts` เริ่มไม่ได้เพราะ sandbox เข้า Docker API ไม่ได้ ใช้ config ชั่วคราวกับ PostgreSQL โดยแยกฐานต่อไฟล์แล้วผ่าน 60 เคสจาก 20 ไฟล์ รวม RLS และทดสอบซ้ำเฉพาะวัคซีนกับฝากเลี้ยง 16 เคส ผ่าน `prisma migrate deploy` รันครบ 7 migrations บนฐานทดสอบ

สคริปต์ Chromium ตรวจการรับฝากทั้งสามทาง การบันทึกจากคลัง การออกใบรับรองและเรียกพิมพ์ แท็บครบกำหนดพร้อมลิงก์โทรและสลับเป็นอังกฤษ `prisma db seed` สองรอบบนฐานทดสอบได้ประวัติข้าวปุ้นหนึ่งรายการและล็อตหนึ่งล็อต

### 2026-12-07 — ล็อกอินและเซสชัน

- **SEC-01/02** หน้าเข้าสู่ระบบพนักงานรับ TOTP และแปลข้อความทั้งไทยและอังกฤษ ตัวเลือกบัญชีเดโมควบคุมจากเซิร์ฟเวอร์และอ่านรหัสสำหรับเติมฟอร์มจาก env ระบบอ่าน Base32 เดิมและบันทึกเป็น AES-256-GCM เมื่อบัญชีที่เปิด MFA ยืนยันรหัสสำเร็จและมีคีย์
- **SEC-03/13** เซสชันพนักงานและเจ้าของสัตว์ต้องตรงกับ tenant จาก Host และผ่านการตรวจสถานะจาก PostgreSQL ทุกคำขอ ฝั่งพนักงานโหลดสิทธิ์และสาขาที่ยังเปิดและผูกอยู่ใหม่ในคำสั่งเดียว
- **SEC-07/12** OTP สุ่มด้วย `randomInt` และ Redis ใช้ `GETDEL` แม้กรอกผิด ตัวนับและวันหมดอายุเปลี่ยนในคำสั่ง Lua เดียว จำกัดแยกตามบัญชีหรือเบอร์และตาม IP ที่ 30 ครั้งต่อ 15 นาทีต่อประเภทงาน การส่ง OTP จริงยังรอช่องทางส่ง

`npx.cmd tsc --noEmit` และ `npx.cmd eslint src/server src/app/login src/app/portal/login` exit 0, `npx.cmd vitest run` ผ่าน 81 เคสจาก 20 ไฟล์ ตรวจ Redis และ PostgreSQL ที่รันอยู่ในเครื่องเพิ่มด้วยคำสั่ง Node ผ่าน tsx โดย OTP ที่ยืนยันพร้อมกันผ่าน 1 จาก 2 คำขอ และตรวจการปฏิเสธ membership หรือ tenant ที่ไม่ตรง

`npx.cmd playwright test e2e/portal-locale.spec.ts e2e/locale.spec.ts --reporter=line` ผ่าน 2 เคสบนเซิร์ฟเวอร์ทดสอบพอร์ต 3038 ปิด dev indicator ในสำเนาทดสอบเพราะ locator `EN` จับปุ่ม Open Next.js Dev Tools ด้วย สคริปต์ Chromium เพิ่มเติมผ่านทั้งการปฏิเสธรหัส TOTP ที่ขาดหรือผิด การเข้ารหัส Base32 เมื่อเข้าระบบสำเร็จ และการเพิกถอนเซสชันทันทีหลังระงับผู้ใช้ ชุด `vitest.int.config.ts` เริ่มไม่ได้เพราะ sandbox เข้า Docker API ไม่ได้ จึงไม่ได้รัน 42 เคสที่รายงานในรอบใบงานนี้

### 2026-12-07 — สิทธิ์อ่านข้อมูลและเขียนรายการตามสาขา

- **SEC-04** `crm/clients.ts` และ `clinical/encounter.ts` ตรวจ `billing:read` ก่อนอ่านการเงิน กรองใบกำกับ ประวัติการตรวจ วัคซีน และ SOAP ย้อนหลังตามสาขาที่เข้าถึงได้
- **SEC-05** `billing/pos.ts` และ `billing/charge.ts` ตรวจ tenant ของเจ้าของและความสัมพันธ์กับสัตว์ในทรานแซกชันก่อนเขียน Migration `20261207120000_tenant_scoped_fk` เพิ่ม FK ผูก tenant ให้ `PosSale` และ `ChargeItem`
- **SEC-09** `pharmacy/dispense.ts`, `pharmacy/prescribe.ts`, `grooming/jobs.ts` และ `boarding/stays.ts` ตรวจสาขาของระเบียนก่อนเขียน `server/policy/ability.ts` จำกัด `report:tenant` ให้ขยายเฉพาะสิทธิ์อ่าน

ตรวจด้วย `npx tsc --noEmit` และ `npx eslint src/modules src/server/policy` (ทั้งคู่ exit 0), `npx vitest run` (81 เคสผ่าน) และชุด integration ผ่าน config ชั่วคราวที่ชี้ไปยัง PostgreSQL 16 แยกจากเดโม (48 เคสผ่าน, พิสูจน์เทสถดถอยล้มก่อนแก้ 8 เคส) Testcontainers เริ่มไม่ได้เพราะ Docker API ปฏิเสธการเข้าถึง `prisma migrate deploy` บนสำเนาฐานเดโมที่มีเจ้าของ 80 รายตรวจ FK ผ่านครบ 3 ตัวและ `v_rls_coverage_gaps` ว่าง

### 2026-09-25 — ป้ายใบกำกับคู่ภาษา, พอร์ทัลสลับภาษา, นำเข้าคำแปล

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (38) + เทสนำเข้าคำแปลและ RLS และ `npx playwright test e2e/portal-locale.spec.ts e2e/locale.spec.ts e2e/walk-in.spec.ts`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| ป้ายบนใบกำกับและใบลดหนี้มีไทยบรรทัดบนและอังกฤษบรรทัดล่าง | `doc-label.tsx`, `pos/receipt.tsx`, `credit-note-print.tsx` | ✅ คลัง `invoice` ใน th/en มีคีย์เท่ากัน ตัวเลขและชื่อคนไม่ถูกแปลเป็นป้าย |
| พอร์ทัลเจ้าของสัตว์สลับภาษาได้ที่หน้าเข้าและหน้าหลัก | `portal/login`, `portal/page.tsx`, `booking-form.tsx` | ✅ Playwright สลับเป็น EN แล้วหัวข้อและปุ่มขอรหัสเป็นอังกฤษ แล้วสลับกลับไทยได้ |
| ตาราง `CatalogTranslation` นำเข้าภาษาเพิ่มได้โดยไม่เพิ่มคอลัมน์ | `catalog-translation.ts`, migration `20260925160000` | ✅ int: นำเข้า en แล้วทับได้ และนำเข้า zh ได้ในแถวใหม่ คนไม่มีสิทธิ์ทำไม่ได้ |

หน้าพนักงานนอก login, หน้าหลัก, เคาน์เตอร์ และเมนู ยังเป็นภาษาไทย ข้อความ error จากเซิร์ฟเวอร์ยังเป็นภาษาไทย

### 2026-09-25 — ห้องตรวจ, สีแผนก, คืนสินค้าและคืนเงินสด

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (37) + `npm run test:int` (32) และ `npx playwright test e2e/credit-and-ui.spec.ts`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| UI-05 ห้องตรวจให้ช่อง SOAP กว้าง ข้อมูลสัตว์อยู่แถบบน ค่าใช้จ่ายติดขอบขวา | `encounters/[id]/workspace.tsx` | ✅ Playwright จอ 1280 ช่องอาการกว้างกว่า 500px และจอ 1440 กว้างกว่า 700px |
| UI-06 สีฝากเลี้ยงตรงกับเมนู และผังกรงมีคำอธิบายว่าแถบสีไม่ใช่สถานะ | `nav.ts`, หน้าหลัก, `boarding/map.tsx` | ✅ การ์ดฝากเลี้ยงเป็น `bg-sky-50` เดียวกับโทนเมนู และมีข้อความ ว่าง/กำลังเข้าพัก |
| บรรทัดใบลดหนี้ คืนสต็อกเข้าล็อตที่ขายไป และคืนเงินสดเมื่อบิลจ่ายครบ | `CreditNoteLine`, `credit-note.ts`, `fefo.ts`, หน้าการเงิน | ✅ int: ขาย 2 คืน 1 สต็อกกลับ 4 เงินในกะลดตามยอดคืน ยอดบนใบกำกับเดิมไม่เปลี่ยน; ไม่ติ๊กคืนเงินหรือคืนเกินจำนวนถูกปฏิเสธ |

คืนเงินสดทำได้เมื่อเปิดกะอยู่และมีสิทธิ์ `billing:refund` คืนเข้าล็อตได้เฉพาะรายการที่เคยตัดสต็อกเป็นล็อต

### 2026-09-25 — ใบลดหนี้ และปิด UI-03, UI-04, UI-08

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (36) + `npm run test:int` (31) และ `npx playwright test e2e/credit-and-ui.spec.ts e2e/walk-in.spec.ts`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| ออกใบลดหนี้จากบิลที่ออกแล้ว ลด `balanceSatang` ไม่แก้ `grandTotalSatang` / `vatSatang` จองเลข `CN` พร้อม audit | `billing/credit-note.ts`, `credit-note-math.ts`, `/bkk/billing` | ✅ int: ลด 150 บาท VAT 9.81 แล้วใบสุดท้ายทำให้ภาษีรวมเท่า 22.90; จ่ายครบและลดเกินยอดค้างถูกปฏิเสธ; ร่าง/ยกเลิก/ไม่มีสิทธิ์ออกไม่ได้; สองคำขอพร้อมกันได้ใบเดียว |
| หน้าเลือกบิล เห็น VAT ก่อนยืนยัน พิมพ์ HTML | `billing/credit-desk.tsx`, `billing/credit-notes/[id]` | ✅ Playwright บัญชี `ann@demo.local` ออกใบจากบิลค้าง 350 บาทเหลือ 200 แล้วเปิดหน้าใบลดหนี้; นุ่นไม่เห็นฟอร์มนี้ |
| UI-03 ข้อความช่วยอย่างน้อย 13px สีไม่จางกว่า stone-500 รวมปุ่มที่กดไม่ได้ | `ui.tsx`, `staff-shell.tsx`, `workspace.tsx`, `button.tsx` | ✅ Playwright วัดคำอธิบายเมนูและ hint ใบลดหนี้ ≥ 13px; ปุ่มออกใบลดหนี้ที่ยังกดไม่ได้เป็น stone-600 บน stone-200 · ยังไม่ได้ซูม 200% และยังไม่ได้ไล่คู่สีทั้งระบบ |
| UI-04 ป้ายค้นสินค้าและสัญญาณชีพ | `pos/desk.tsx`, `workspace.tsx` | ✅ Playwright กรอกช่องค้นและอุณหภูมิ/ชีพจร/หายใจแล้วป้ายกับหน่วยยังอยู่ |
| UI-08 รับสัตว์ยุบค้นหาหลังเลือกสัตว์ ฟอร์มกรูมมิ่งอยู่ข้างคิว | `reception-desk.tsx`, `grooming/desk.tsx` | ✅ Playwright เลือกข้าวปุ้นแล้วช่องค้นหาย ปุ่มเปิดเคสอยู่ในจอ 390×844; เปิดคิวอยู่ทางขวาของคิวบนจอ 1280 และอยู่ในจอมือถือ |

ยังไม่คืนสินค้าเข้าสต็อก และยังไม่คืนเงินสดเมื่อบิลจ่ายครบ — สคีมาใบลดหนี้ไม่มีบรรทัดสินค้า และสิทธิ์คืนเงินเป็นคนละเรื่อง

### 2026-09-20 — เปิด/ปิดกะเงินสด

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (32) + `npm run test:int` (27) + `npx playwright test` (1)

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| เปิดกะ / ปิดกะ คิดยอดที่ควรมี = เงินทอนตั้งต้น + เงินสดรับ | `billing/shift.ts`, `/bkk/billing` | ✅ int: เปิดซ้ำไม่ได้; เงินทอน 2,000 + consult 350 = 2,350; ปิดแล้วยอดตรง |
| รับเงินสดไม่ได้ถ้ายังไม่เปิดกะ | `invoice.ts` ผูก `Payment.shiftId` | ✅ int โยน «เปิดกะเงินสดก่อนรับเงินสด»; POS ปิดปุ่มเงินสดและชี้ไปหน้ากะ |
| ผลต่างต้องมีเหตุผล + `cash:approve_variance` | `closeCashierShift` | ✅ int นับขาด 20 บาท: ไม่มีเหตุผล/ไม่มีสิทธิ์อนุมัติแล้วปิดไม่ได้ |

ยังไม่ออกใบลดหนี้ (ตาราง `CreditNote` มีในสคีมาแล้ว ไม่มี use-case/หน้า)

### 2026-09-20 — Playwright e2e เส้นทาง walk-in

ตรวจด้วย `npx playwright test` → 1 passed (Chromium, ~8s) บน Docker + seed + `npm run dev`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| ติดตั้ง `@playwright/test` และ Chromium | `package.json`, `playwright.config.ts` | ✅ `npx playwright test` ผ่าน |
| เทสเปิดเคสลูกค้าใหม่ในหน้าเดียว: ล็อกอินนุ่น → สร้างเจ้าของ+สัตว์ → ชั่งน้ำหนัก → เปิดเคส | `e2e/walk-in.spec.ts` | ✅ ถึง `/bkk/encounters/{id}` มีเลข VN และน้ำหนัก 4.2; จับเวลาในเทส < 60 วินาที (ไม่ใช่จับเวลากับเจ้าหน้าที่จริง) |
| เพิ่ม job `e2e` ใน CI | `.github/workflows/ci.yml` | เขียนแล้ว ยังไม่เห็นผลรันบน GitHub ในเซสชันนี้ |

ยังไม่ได้จับเวลา walk-in กับเจ้าหน้าที่คลินิกจริง — ข้อนั้นยังอยู่ในคิว

### 2026-09-20 — ปิด UI-01, UI-02, UI-07

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (32) + `npm run test:int` (24, Docker) และ HTTP หลังล็อกอิน `nune@demo.local` / `ek@demo.local` / `jo@demo.local`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| ส่ง `can` จากเซิร์ฟเวอร์ แล้วซ่อน SOAP/สั่งยา/ลงนาม/เรียกเข้าตรวจถ้าไม่มีสิทธิ์ | `encounter.ts`, `workspace.tsx` | ✅ int: receptionist `can.clinicalRead=false`; HTTP นุ่นไม่มี «บันทึกร่าง/ลงนาม/SOAP» มีข้อความเคาน์เตอร์; เอกยังมี SOAP + ลงนาม |
| POS ห้ามเพิ่มของที่ FEFO ใช้ไม่ได้ ทั้ง UI และ use-case | `pos.ts`, `fefo.ts`, `pos/desk.tsx`, `pos.int.test.ts` | ✅ int 3 เคส: สต็อก 0 / ล็อตหมดอายุอย่างเดียว ไม่สร้าง ChargeItem; มีล็อตใช้ได้จึงเพิ่มได้ |
| seed PRED5 + ล็อตยาควบคุม/ของหน้าร้าน และแยก empty state ทะเบียน | `seed-demo.ts`, `inventory/controlled/` | ✅ หลัง `prisma db seed`: PRED5 `isControlled`, ล็อต 50, `ControlledDrugEntry` 1 แถว; HTTP โจมีตัวเลือก Prednisolone ไม่ขึ้น «ยังไม่มียาควบคุม» |

ตรวจ HTML ที่เซิร์ฟเวอร์เรนเดอร์หลังล็อกอิน และเทส PostgreSQL จริง — เส้น walk-in มี Playwright แล้ว ดูหัวข้อ 2026-09-20 ด้านบน

### 2026-09-20 — สเปกเลย์เอาต์คอนโซลผู้ดูแล (เอกสารอย่างเดียว ไม่แตะโค้ด)

- ผู้ใช้ส่งภาพแดชบอร์ดของผลิตภัณฑ์อื่นมาเป็นตัวอย่างหน้าตาที่อยากได้ → เก็บภาพไว้ที่ [ui-review/2026-09-20/30-admin-layout-reference.jpg](ui-review/2026-09-20/30-admin-layout-reference.jpg) และแปลงเป็นข้อกำหนดใน [docs/12 §11](12-admin-console.md)
- §11 ระบุ: รับ/ไม่รับอะไรจากภาพ, โครง 3 คอลัมน์ + จุดตัดจอ, แถบบน, หมวดเมนู, **ADM-00 หน้าแรกคอนโซล** (การ์ดใหม่ พร้อมแหล่งข้อมูลรายใบ), โทเคนภาพที่ใช้ของเดิมใน `globals.css`, คอมโพเนนต์ที่ต้องสร้าง, แท็บเล็ต/มือถือ, การเข้าถึง
- **ไม่รับจากภาพ:** วิดเจ็ต AI และแชทบอท (นอกสแต็ก), sparkline ใต้ KPI (ไม่มีข้อมูลย้อนหลังจริง), ภาพถ่าย/ภาพประกอบใหญ่ · การ์ดที่ยังไม่มีแหล่งข้อมูลให้ซ่อน ไม่ใช่แสดง 0
- เปิดช่องว่างใหม่ **G6** (ไม่มีกล่องข้อความของพนักงาน → ยังใส่ไอคอนกระดิ่งไม่ได้) และคำถาม **U1–U3** ใน docs/12 §11.10 · เพิ่มแถว ADM-00 ใน docs/12 §3 และเส้นทาง `settings` ใน [docs/01](01-architecture.md)
- **ยังไม่ได้เขียนโค้ดและยังไม่ได้รันเทสรอบนี้** เพราะแก้เฉพาะเอกสารกับไฟล์ภาพ — สเปกนี้ยังไม่ได้ผ่านการทดลองทำจริงบนจอใด ๆ ตัวเลขความกว้าง/จุดตัดจอเป็นข้อเสนอที่ต้องตรวจกับ iPad จริงตอนลงมือ

### 2026-09-20 — รีวิว UI จากภาพหน้าจอ (ยังไม่แก้แอป)

- ตรวจภาพเดสก์ท็อปวันที่ 18 ก.ย.: dashboard, รับสัตว์/ค้นหา/เลือกสัตว์, นัดหมาย, POS, ฝากเลี้ยง, กรูมมิ่ง, คิว, ห้องตรวจด้วยบัญชีต้อนรับ, ลูกค้า, คลัง, ห้องยา, ทะเบียนยาควบคุม และ login; หลักฐานอยู่ใน [ui-review/2026-09-18](ui-review/2026-09-18/)
- จับภาพมือถือจริง 390×844 วันที่ 20 ก.ย.: [พนักงาน](ui-review/2026-09-20/20-staff-login-mobile.png) และ [พอร์ทัลลูกค้า](ui-review/2026-09-20/21-portal-login-mobile.png) — ทั้งสองหน้าฟอร์มไม่ล้นแนวนอนในภาพ ปุ่มและข้อความหลักไม่ถูกตัด คืน viewport หลังตรวจแล้ว
- ภาพรวม: โทนครีม–เขียวและฟอนต์ไทยเข้ากันดี โครง card สม่ำเสมอ; จุดควรปรับคือความชัดข้อความรอง สัดส่วนห้องตรวจ สถานะสินค้า และปุ่มตามสิทธิ์ แยกข้อบกพร่องออกจากข้อเสนอด้านดีไซน์ใน §2
- ตรวจรอบนี้: `npm run typecheck` → exit 0; `npm run lint` → exit 0; `npm test` → 11 files / 32 tests passed แต่มี ioredis connection error ใน stderr ของ rate-limit test ไม่ใช่หลักฐานว่า Redis ทำงาน
- ข้อจำกัด: `docker compose ps` → ต่อ Docker engine ไม่ได้ จึงยังตรวจหน้าภายใน/พอร์ทัลหลังล็อกอินบนมือถือซ้ำไม่ได้ ไม่ได้ทดสอบใบพิมพ์ รายการจ่ายยาที่มีข้อมูล หรือ keyboard navigation ครบทุกหน้า ไม่รัน integration/build เพราะรอบนี้เพิ่มเฉพาะเอกสารและภาพ; unit/typecheck/lint ไม่ยืนยันคุณภาพภาพหน้าจอ ภาพ `19-inventory-mobile-top.png` เดิมมีปัญหาการ capture จึงไม่นำมาตัดสิน responsive

### 2026-09-18 — ปิด CQ-01–CQ-07

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (32) + `npm run test:int` (21, Docker)

| CQ | แก้ที่ | สถานะการตรวจสอบ |
| --- | --- | --- |
| CQ-01 zod + จำนวนยาต้องเป็นบวก | `prescribeInputSchema`, `prescribe.ts`, `prescribeAction`, `pos.ts` | ✅ unit schema ปฏิเสธ `-2` และวัน 0; int ไม่สร้าง Prescription |
| CQ-02 outbox ต่อทรานแซกชัน | `src/server/context.ts` AsyncLocalStorage | ✅ int: rollback แล้ว tx ถัดไปไม่มี event ค้าง |
| CQ-03 เรียก writeAuditLog | SOAP ลงนาม, สั่งยา, จ่ายยา, ออกบิล | ✅ int: `soap.signed` และ `invoice.issued` มีแถว AuditLog |
| CQ-04 fixture พนักงาน + app_user | `staffContext(h.app, seed)` | ✅ เทส SOAP/บิล/ยา/ฝาก/เช็คอิน/เคสใช้ h.app |
| CQ-05 assert VAT จริง | `invoice.int.test.ts` คาด 2,290 | ✅ int ผ่าน — ถ้าสูตรผิดเทสแดง |
| CQ-06 lint relative ข้ามโมดูล | `eslint.config.mjs` + `lint-boundary.test.ts` | ✅ unit บล็อก `../clinical/soap` ให้อนุญาต `./dose` |
| CQ-07 เทสไม่ผูกนาฬิกาตายตัว | stay/dispense ใช้วันธุรกิจไทยเลื่อนจากวันนี้ | ✅ stay.int.test 3 เคสผ่าน |

### 2026-09-18 — รีวิวคุณภาพโค้ด (ไม่แก้โค้ดธุรกิจ)

- ตรวจ Server Actions/use-case, transaction/outbox, audit, fixture/assertion ของเทส และกฎ import; จุดแข็งที่เห็นคือแยกโมดูลธุรกิจ, ใช้ Decimal/สตางค์ และมีเทส PostgreSQL จริง แต่ยังมีช่องว่างตาม CQ ใน §2
- `npm run typecheck` / `npm run lint` → exit 0 หลังเพิ่มสคริปต์; `npm test` → 26 passed; `npm run test:int` → **18 passed / 1 failed** จากเทสฝากเลี้ยงที่ผูกกับเวลาจริง (CQ-07) ไม่ได้แก้/skip เทสเพื่อให้ผ่าน
- `npx tsx scripts/review-code-quality.ts` → exit 0: ยืนยัน CQ-01–03 ด้วย `app_user` + actor พนักงานใน testcontainer และ CQ-06 ด้วย ESLint API; เป็นสคริปต์แสดงหลักฐาน ไม่ใช่ regression test ที่รับรองพฤติกรรมผิด
- แก้เฉพาะ STATUS และเพิ่มสคริปต์ข้างต้น; ไม่รัน build/UI/e2e รอบนี้เพราะไม่ได้แก้แอป และไม่อ้างว่าตรวจทุกเส้นทางแล้ว

### 2026-09-18 — ทะเบียนยาควบคุมตามคำตอบ Q3

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` + `npm run test:int` (เทสทะเบียนยาควบคุม)

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| คิวรีทะเบียน 1 ยา × 1 สาขา × 1 เดือน อ่าน `balanceAfterBase` ตรง ๆ | `src/modules/inventory/controlled-register.ts` | ✅ int: ยกมา ส.ค. 90 กันยายนจ่าย 5 คงเหลือ 85 ไม่ mismatch |
| หน้าพิมพ์ + CSV ไม่มีปุ่มแก้ | `inventory/controlled/` | เขียนแล้ว — ตรวจ typecheck; พิมพ์จริงยังไม่ได้คลิก |
| seed ตั้ง PRED5 เป็นยาควบคุม | `prisma/seed-demo.ts` | เขียนแล้ว ต้อง `npx prisma db seed` ใหม่ถึงจะเห็นในคลินิกตัวอย่าง |
| Q5 LINE ยังไม่ทำ ตามผู้ใช้ | STATUS §3 | บันทึกแล้ว ไม่แตะโมดูลแจ้งเตือน |

### 2026-09-18 — ปิด DEF-01–DEF-10

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (25) + `npm run test:int` (17, Docker) และ `npx prisma migrate deploy` กับ Postgres ท้องถิ่น (migration `20260918140000_protect_signed_and_issued`)

| Defect | แก้ที่ | สถานะการตรวจสอบ |
| --- | --- | --- |
| DEF-01 ไม่จ่ายล็อตหมดอายุ | `src/modules/inventory/fefo.ts` | ✅ int: ล็อต `2000-01-01` จ่ายไม่ได้ ไม่มี ChargeItem/Dispense |
| DEF-02 SOAP ต้องมี `clinical:read` | `src/modules/clinical/encounter.ts` | ✅ int: receptionist `patient:read` ได้ `soapNotes=[]` |
| DEF-03 ห้ามล้าง `signed_at` | migration `protect_signed_soap` | ✅ int: UPDATE `signedAt=null` ถูก trigger บล็อก; addendum ได้ |
| DEF-04 ออกบิลพร้อมกัน | `invoice.ts` `SELECT … FOR UPDATE` + claim `status=OPEN` | ✅ int: `Promise.allSettled` สองครั้งได้บิลเดียว |
| DEF-05 ย้อนบิลเป็น DRAFT | migration `protect_issued_invoice` | ✅ int: UPDATE status DRAFT หลังออกถูกบล็อก |
| DEF-06 คืนค้าง `[เข้า, ออก)` | `checkOutStay` บันทึกวันออกก่อนคิดเงิน | ✅ int: ค้าง 1 คืนคิด 50,000 ไม่คิดวันออก |
| DEF-07 กันข้ามสาขา | `ctx.can(..., { branchId })` หลังโหลด resource | ✅ int: สาขา OTHER อ่านเคส BKK → ForbiddenError |
| DEF-08 OTP production ไม่บอกว่าส่งแล้ว | `issueOwnerOtp` คืนข้อผิดพลาดถ้าเป็น production | ✅ unit: `NODE_ENV=production` → ไม่ ok / ไม่มี devOtp |
| DEF-09 ไม่มี fallback ราคา/VAT7 | `stays.ts` ต้องมี BOARD-NIGHT | ✅ int: ลบรายการบริการแล้วเช็คอินไม่ได้ |
| DEF-10 จำกัด OTP/ล็อกอิน | `rate-limit.ts` (เทสใช้หน่วยความจำ, มี Redis เมื่อ `REDIS_URL`) | ✅ unit: OTP 4 ครั้งที่ 4 ถูกบล็อก; staff 6 ครั้งที่ 6 ถูกบล็อก |

ยังไม่ได้ส่ง SMS จริง และยังไม่ได้ยิง brute force ข้ามหลายโปรเซส — เกณฑ์ปิดข้อ 08 คือห้ามบอกว่าส่งสำเร็จเมื่อยังไม่มีช่องทางส่ง

### 2026-09-18 — ตรวจงานโดยไม่แก้โค้ดธุรกิจ

- อ่าน STATUS/สถาปัตยกรรม/ความปลอดภัย และเทียบเส้นทาง billing, pharmacy, clinical, boarding, scheduling, portal กับเอกสารโดเมน; ตรวจ migrations และสิทธิ์ฐานข้อมูลด้วย
- เปิด defect ใน §2 พร้อมจุดแก้ วิธีทำซ้ำ และเกณฑ์ปิดงาน; ทั้งหมด **OPEN / ยังไม่แก้ / ยังไม่มอบหมาย**
- เพิ่ม `scripts/review-defects.ts` สำหรับทำซ้ำ DEF-01–DEF-07: `npx tsx scripts/review-defects.ts` ใช้ PostgreSQL 16 ใน testcontainer แยกและปิดทิ้งเมื่อจบ; seed ใช้ migrator แต่การทดสอบใช้ `app_user` ไม่แตะข้อมูลคลินิกจริง
- ผลรันชุดเดิม: `npm run typecheck` และ `npm run lint` → exit 0; `npm test` → 22 passed; `npm run test:int` → 11 passed (9 files) **ไม่ครอบคลุม defect ที่พบในรอบนี้**
- `npm run build` → exit 0, สร้าง production build และ static pages 9/9; ไม่ใช่หลักฐานว่า workflow ทั้งหมดถูกต้อง
- `npm run db:check-rls` → exit 1 เพราะสคริปต์ไม่โหลด `.env`; รัน `node --env-file=.env --import tsx scripts/check-rls-coverage.ts` → exit 0, `v_rls_coverage_gaps` ว่าง
- ขอบเขตที่ยังไม่ได้ตรวจ: การคลิก UI/e2e ทั้งวงจร, SMS จริง, deployment จริง และทุกเงื่อนไข concurrency; ไม่ได้อ้างว่าระบบปราศจาก defect อื่น
- มีไฟล์แก้ไข/ไฟล์ใหม่ค้างอยู่ก่อนเริ่มตรวจจำนวนมาก; รอบนี้เพิ่มเฉพาะสคริปต์ทำซ้ำและบันทึกนี้ ไม่ commit/push และไม่แก้งานเดิม

### 2026-09-18 — UI รอบต่อ: เวลาไทย / ยืนยันก่อนทำรายการสำคัญ / คิวเดินได้

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (22) และ HTTP หลังล็อกอิน `nune@demo.local`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| datetime-local ถือเป็นเวลาไทย ไม่ตามโซนเครื่องเซิร์ฟเวอร์ | `src/modules/shared/date.ts` + นัด/ฝาก/พอร์ทัล | ✅ unit 4 เคสใหม่; ตารางวันนี้ใช้ `bangkokBusinessDate` |
| ช่องนัด/ฝาก/พอร์ทัลมีเวลาตั้งต้น, กด Enter ในช่องค้นไม่ส่งฟอร์ม | `live.tsx`, `owner-pet-picker.tsx` | ✅ หน้า appointments/boarding มีป้ายวันและเวลา |
| เวลารอคิวเดินทุก 30 วินาที + ปุ่มรีเฟรชกระดานคิว | `WaitMinutes`, หน้าหลัก/คิว/รับสัตว์/เคส | ✅ HTTP หน้าคิวมี «รีเฟรชคิว» |
| ยืนยันก่อนลงนาม SOAP / ชำระเงิน / ยกเลิกนัด / เช็คเอาท์ / ส่งมอบกรูมมิ่ง | encounter, POS, นัด, ฝาก, กรูมมิ่ง | เขียนแล้ว — confirm เป็น `window.confirm` ต้องคลิกในเบราว์เซอร์ |
| เปิดเคสต้องกรอกน้ำหนัก (เติมค่าล่าสุดให้ถ้ามี) | `reception-desk.tsx` | ✅ หน้า reception มีคำว่าน้ำหนัก |
| 404 ภาษาไทย, พิมพ์ฉลากยาไม่ดึงคิวทั้งหน้า | `src/app/not-found.tsx`, `error.tsx`, pharmacy | ✅ `/bkk/missing-nope` → 404 «ลิงก์นี้ไม่มีในระบบ» |

### 2026-09-18 — UI โรงพยาบาลให้ครบแผนก (ภาษาไทย / ขั้นตอนชัด)

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (18) และ HTTP จริงหลังล็อกอิน `nune@demo.local` / `jo@demo.local` / `ek@demo.local`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| แถบนำทางมีหน้าปัจจุบัน, เมนูมือถือครบ, นาฬิกาไทย | `src/components/staff/staff-shell.tsx`, `layout.tsx` | ✅ HTTP 200 ทุกหน้าแผนกหลังล็อกอิน |
| ป้ายสถานะเป็นภาษาไทยทั้งระบบ (คิว/นัด/ยา/กรูมมิ่ง/บิล) | `src/components/staff/labels.ts`, `ui.tsx` | ✅ หน้า encounter ไม่โชว์ WAITING ให้คนอ่าน |
| ค้นแล้วเลือกคน/สัตว์จากรายการ ไม่เดาผลแรก | `owner-pet-picker.tsx` + นัด/ฝาก/กรูมมิ่ง/POS | ✅ หน้า POS มีคำว่าเลือกลูกค้าก่อนคิดเงิน |
| หน้าหลักมีคิวรอจริง + งานถัดไป | `src/app/(staff)/[branch]/page.tsx` | ✅ HTTP 200 «สวัสดีตอนเช้า คุณนุ่น ต้อนรับ» |
| SOAP ฟิลด์ไทย, สัญญาณชีพ, ประวัติที่ลงนาม, โปรไฟล์สัตว์/เจ้าของ | `encounters/.../workspace.tsx`, `clients/[ownerId]`, `pets/[petId]` | ✅ เปิดเคสจริง + โปรไฟล์แพร/ข้าวปุ้น 200 |
| พอร์ทัลเจ้าของ: จองมีป้ายกำกับ, นัด/บิล/บันทึกดูแลเป็นไทย | `src/app/portal/` | ✅ หน้า login พอร์ทัล 200 |

เส้น walk-in มี Playwright แล้ว (`npm run test:e2e`) — ยังไม่ได้จับเวลากับเจ้าหน้าที่คลินิกจริง

### 2026-09-18 — เฟส 1 วงจรคลินิก + UI โรงพยาบาลสัตว์สีสัน

ตรวจด้วย `npm run typecheck` + `npm run lint` + `npm test` (18) + `npm run test:int` (11, Docker) และ HTTP จริงหลังล็อกอิน `nune@demo.local`

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| ระบบสี cream/teal/coral + แถบนำทางพนักงาน | `src/app/globals.css`, `src/app/(staff)/[branch]/layout.tsx` | ✅ หน้า login/dashboard 200 หลังล็อกอิน |
| SOAP ร่าง/ลงนาม/addendum + vital + คำสั่ง lab | `src/modules/clinical/` | ✅ int test ลงนามแล้วแก้ไม่ได้ |
| สั่งยาตามน้ำหนัก + จ่ายยา FEFO + ChargeItem ใน tx เดียว | `src/modules/pharmacy/` | ✅ int test US-07 ตัดล็อตหมดอายุก่อน, unit dose 14 เม็ด |
| VAT ระดับบิล + ออกบิลจองเลขตอนออก + ห้ามแก้หลัง ISSUED | `src/modules/tax/compute-invoice-totals.ts`, `src/modules/billing/` | ✅ unit 3 + int ออก INV แล้ว trigger บล็อกแก้ยอด |
| POS รวมรายการค้าง + ตัดสต็อกตอนปิดบิล | `src/app/(staff)/[branch]/pos/` | ✅ HTTP 200, สินค้าหน้าร้านโชว์ (ยา RX ถูกซ่อน) |
| คลังรับเข้าล็อต + ผังกรง + ค่าห้อง idempotent | `inventory/`, `boarding/` | ✅ int รันคิดค่าห้องซ้ำยอดไม่เพิ่ม; หน้ากรง 200 |
| กรูมมิ่งคิว + พอร์ทัลจอง/ดูสัตว์/ใบเสร็จ | `grooming/`, `src/app/portal/` | ✅ หน้า 200; จองพอร์ทัลเป็น REQUESTED |
| seed แค็ตตาล็อก ยา อาหาร กรง 6 ใบ TaxProfile ~80 ลูกค้า | `prisma/seed-demo.ts` | ✅ `prisma db seed` ผ่าน |
| รีวิว TL: นุ่นโดน 500 ที่ห้องยา/คลัง/POS | หน้า Forbidden + `searchProducts` รับ `billing:read` + เคสใช้ `patient:read` | ✅ pharmacy/inventory 200 (ข้อความไม่มีสิทธิ์), POS 200 |
| กติกาห้าม AI Slop เป็น AGENTS.md §11 + เช็กลิสต์ §11.5 ผูกเข้า Definition of Done §9 | `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/petcare.mdc`, `.github/copilot-instructions.md` | เอกสารล้วน ไม่แตะโค้ด — ยังไม่มี lint rule บังคับ (ตรวจด้วยคนตอนรีวิว) |
| บันทึกคำตอบ Q2/Q3/Q4 + เปิด Q6 (VAT สินค้า) | `docs/06-billing-pos-and-tax.md` §6.2, `docs/05-inventory-and-pharmacy.md` §6.1, `docs/11-data-import.md` (ใหม่), `AGENTS.md` §4 | เอกสารล้วน ไม่แตะโค้ด — ยังไม่ได้ทำรายงานยาควบคุมและเครื่องมือนำเข้า |
| ออกแบบคอนโซลผู้ดูแล 22 หน้าจอ (ADM-01…17, PLT-01…05) + เมทริกซ์สิทธิ์ + ช่องว่างสคีมา G1-G5 | `docs/12-admin-console.md` (ใหม่), `docs/01-architecture.md` §4, `AGENTS.md` §4 | เอกสารออกแบบล้วน ยังไม่มีโค้ด — ทุกฟิลด์ที่อ้างถึงตรวจกับ `prisma/schema.prisma` แล้ว |
| ผังเส้นทางทั้งระบบ (sitemap) ครอบคลุม staff / portal / platform / API + ตารางเส้นทาง settings → ADM | `docs/01-architecture.md` §4.1 | เอกสารล้วน — เส้นทางที่มีอยู่จริงตรวจกับ `src/app/` แล้ว ที่เหลือเป็นเป้าหมายการออกแบบ |
| ออกแบบรองรับสองภาษา ไทย/อังกฤษ 100% — คลังข้อความ, error เป็น code+params, ข้อมูล/เอกสารสองภาษา, เกณฑ์ทดสอบ | `docs/13-i18n.md` (ใหม่), `AGENTS.md` (กติกาภาษา + แผนที่เอกสาร), `docs/12` ADM-18, `docs/01` §4.1 | เอกสารออกแบบล้วน — ยังไม่เลือกไลบรารี (Q8) และยังไม่แตะโค้ด |
| หน้าแรก `/` เป็นหน้าเว็บจริง — ทางเข้าพนักงาน (`/login`) และเจ้าของสัตว์ (`/portal/login`) + ชื่อคลินิกจาก subdomain | `src/app/page.tsx`, `src/server/public-tenant.ts` (ใหม่) | ✅ `typecheck` + `lint` + `npm test` (26 ผ่าน) + HTTP 200 จริงที่ `/` มีลิงก์ทั้งสองทางและชื่อคลินิกจากฐานข้อมูล · **หนี้:** ข้อความยังฝังในไฟล์ รอ i18n ระยะ A (docs/13) · เส้นทาง redirect ของผู้ที่ล็อกอินแล้วไม่ได้แก้และไม่ได้ทดสอบซ้ำในรอบนี้ |

### 2026-09-17 — ออกแบบระบบทั้งชุด

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| เอกสารออกแบบ 11 ไฟล์ | `README.md`, `docs/00` … `docs/10` | เขียนเสร็จ ยังไม่มีคนรีวิว |
| สคีมาฐานข้อมูล 80+ ตาราง | `prisma/schema.prisma` | ✅ ผ่าน `prisma validate` และ `prisma format` แล้ว (Prisma 6.19.3) |
| SQL สำหรับ RLS / trigger / constraint | `prisma/migrations/manual/001_rls_and_constraints.sql` | ⚠️ **ยังไม่เคยรันกับ PostgreSQL จริง** |
| ตัวแปรสภาพแวดล้อม | `.env.example` | เขียนเสร็จ |
| ไฟล์บริบทสำหรับ AI | `AGENTS.md`, `CLAUDE.md`, `.cursor/`, `.github/` | เขียนเสร็จ |
| **แก้ชื่อคอลัมน์ให้เป็น snake_case** — ใส่ `@map` 729 ฟิลด์ | `prisma/schema.prisma` | ✅ แก้แล้ว + `prisma validate` ผ่าน |

### 2026-09-17 — สร้าง GitHub repo

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| `git init` + remote `origin` | https://github.com/yutinfo/petcare-clinic.git | ✅ เชื่อมแล้ว |
| `.gitignore` สำหรับ Next.js / env / เทส | `.gitignore` | เขียนเสร็จ |

### 2026-09-17 — เฟส 0 รากฐาน

ผู้ใช้สั่งให้ทำตามเอกสาร (ไม่รอเลือก A/B) → เดินเส้นทาง A ตาม roadmap

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| โครง Next.js 15 + TS strict + Tailwind 4 + ปุ่ม shadcn | `package.json`, `src/app/`, `src/components/ui/button.tsx` | ✅ `npm run build` ผ่าน (Next 15.5.25) |
| ESLint ห้าม `modules/` import `next/*` และ `@/app` | `eslint.config.mjs` | ✅ `npm run lint` ผ่าน |
| docker-compose (postgres 16, redis, minio จาก quay.io, mailhog) | `docker-compose.yml` | ✅ `docker compose up -d` แล้ว postgres healthy |
| migration สคีมา + RLS/trigger | `prisma/migrations/20260917120000_init`, `...20001_rls_and_constraints` | ✅ `prisma migrate deploy` กับ Postgres 16 จริง และกับ testcontainers |
| `AppContext` + `set_config('app.tenant_id')` + emit → OutboxEvent | `src/server/context.ts` | ✅ เทส outbox ผ่าน |
| เทส RLS "อ่านข้าม tenant ไม่ได้" + WITH CHECK + `v_rls_coverage_gaps` ว่าง | `src/server/db/rls.int.test.ts` | ✅ `npm run test:int` ผ่าน (5 tests) |
| Auth.js v5: staff (รหัสผ่าน+TOTP) / owner (OTP เบอร์โทร) | `src/server/auth/` | เขียนแล้ว ยังไม่มีเทสล็อกอินจริง / ยังไม่มีหน้า login |
| seed permission + บทบาทสำเร็จรูป 9 แบบพนักงาน + PET_OWNER | `prisma/seed.ts`, `src/modules/identity/permissions.ts` | ✅ `npx prisma db seed` ผ่าน (ใช้ `MIGRATE_DATABASE_URL`) |
| AuditLog helper + Outbox worker (BullMQ) | `src/server/audit.ts`, `src/server/jobs/` | drainOutbox เทสผ่าน; โปรเซส `npm run worker` ยังไม่ได้รันค้าง |
| money / bahtText / วันที่ พ.ศ. / DocumentSequence | `src/modules/shared/`, `src/modules/tax/` | ✅ unit 9 tests + int sequence ผ่าน |
| CI | `.github/workflows/ci.yml` | เขียนแล้ว ยังไม่เห็นผลรันบน GitHub |

### 2026-09-17 — หน้า login + เคาน์เตอร์เช็คอิน

| สิ่งที่ทำ | ไฟล์ | สถานะการตรวจสอบ |
| --- | --- | --- |
| หน้า login พนักงาน + OTP เจ้าของสัตว์ | `src/app/login/`, `src/app/portal/` | ✅ ล็อกอิน `nune@demo.local` แล้วได้ cookie จริง |
| middleware กันหน้า staff ถ้ายังไม่ล็อกอิน + slug จาก host/localhost | `src/middleware.ts`, `src/server/tenancy.ts` | ✅ `/bkk/reception` ไม่มีเซสชัน → 307 `/login` |
| seed คลินิก `demo` สาขา BKK + นุ่น/หมอเอก + แพร/ข้าวปุ้น | `prisma/seed-demo.ts` | ✅ `prisma db seed` ผ่าน |
| ค้นหาช่องเดียว (ชื่อ/เบอร์/รหัส) | `src/modules/crm/search-clients.ts` | ✅ int test ผ่าน |
| สร้างลูกค้าใหม่ 4 ช่อง | `src/modules/crm/create-owner-pet.ts` + ฟอร์มในหน้าเคาน์เตอร์ | เขียนแล้ว ตรวจผ่านหน้า UI ว่าฟอร์มโชว์ |
| เช็คอิน → Encounter + น้ำหนัก + คิววันนี้ | `src/modules/clinical/check-in.ts`, `src/app/(staff)/[branch]/reception/` | ✅ int test + เปิดเคสจริงได้ `VN-BKK-2569-000001` หน้า encounter แสดงน้ำหนัก/แพ้ยา |

> **บันทึกการแก้จุดบกพร่อง (2026-09-17):** สคีมาฉบับแรกไม่ได้ใส่ `@map` ทำให้ Prisma
> สร้างคอลัมน์เป็น camelCase (`"tenantId"`) ขณะที่ SQL ทุกไฟล์อ้างเป็น snake_case
> (`tenant_id`) — RLS policy และ trigger ทั้งหมดจะรันไม่ผ่าน แก้แล้วด้วย
> `prisma-case-format --map-field-case=snake` โดย**คงชื่อตารางเป็น PascalCase**
> เพื่อให้ตรงกับ SQL ที่เขียนไว้ (กติกาการตั้งชื่ออยู่ใน [AGENTS.md §6](../AGENTS.md))

**ข้อตกลงที่ผู้ใช้เลือกไว้แล้ว:** Next.js + PostgreSQL · multi-tenant SaaS หลายคลินิก ·
ใบเสร็จ/ภาษีตามระเบียบไทย · พอร์ทัลลูกค้าจองออนไลน์
(ยังไม่เลือก: การแจ้งเตือนผ่าน LINE — ออกแบบเป็น adapter รอไว้แล้วแต่ยังไม่ทำ)

---

## 2. คิวงานถัดไป (เรียงตามลำดับที่ควรทำ)

- [x] ใบงาน 07 บันทึกวัคซีน ออกใบรับรอง ติดตามวันนัด และตรวจวัคซีนก่อนรับฝาก
- [x] เพิ่มหน้าลงทะเบียนและกู้คืน MFA (2026-12-07) · ขั้นต่อไป: บังคับ MFA ตามบทบาทหลังผู้จัดการตั้งค่าครบ
- [x] ลบข้อความรหัสผ่านเดโมจากหน้าคลังและเภสัช และแก้ locator สลับภาษา — ทำไปพร้อมรอบอัปเกรด (5766a16) ตรวจซ้ำ 2026-12-07 ไม่พบ `demo1234` ใต้ `src/app/(staff)/` แล้ว
- [ ] ฝั่งหน้า POS แปลรหัส `BILLING_OWNER_NOT_FOUND`, `BILLING_PET_OWNER_MISMATCH` และ `BILLING_POS_SALE_NOT_FOUND` จาก action ผ่านคลังข้อความไทยและอังกฤษ ปัจจุบัน `fail()` ส่ง `Error.message` ให้หน้าจอโดยตรง

### UI review — ปิด UI-01–08 เมื่อ 2026-09-25

P2 = กระทบการอ่าน/ความเข้าใจ/ขั้นตอนทำงาน ควรแก้ก่อนเก็บรายละเอียด; P3 = ข้อเสนอปรับดีไซน์ ไม่ใช่ความผิดของกฎธุรกิจ ภาพเดสก์ท็อปเป็นหลักฐานวันที่ 18 ก.ย. และตรวจ source ประกอบวันที่ 20 ก.ย. ต้อง capture ใหม่หลังแก้ ไม่ถือว่าทดสอบ responsive ภายในระบบครบแล้ว

| ID / ระดับ / สถานะ | สิ่งที่พบและหลักฐาน | แนวแก้และเกณฑ์ตรวจรับ |
| --- | --- | --- |
| UI-01 / P2 / ✅ ปิด | บัญชีต้อนรับยังเห็น SOAP ที่แก้ไขได้ ปุ่มบันทึกร่าง และแท็บสั่งยา ทำให้เข้าใจว่าสามารถทำงานนั้นได้ แม้ backend ตรวจสิทธิ์แล้ว [ภาพห้องตรวจ](ui-review/2026-09-18/12-encounter-reception-role.png); `src/app/(staff)/[branch]/encounters/[id]/workspace.tsx:296` ปิดช่องเฉพาะเมื่อ signed ไม่อิงสิทธิ์ | ส่ง `can` จาก `getEncounterWorkspace` แล้วซ่อนฟอร์มตามสิทธิ์; HTTP นุ่นไม่มี SOAP/ลงนาม, เอกยังมี; server `clinical:write` ยังบังคับอยู่ |
| UI-02 / P2 / ✅ ปิด | POS สินค้าคงเหลือ 0 กับ 30 ใช้ card และลักษณะปุ่มเหมือนกัน จำนวนคงเหลือเป็นข้อความเล็ก [ภาพ POS](ui-review/2026-09-18/07-pos-selected.png); `pos/desk.tsx:124` disabled ตรวจเฉพาะ owner/pending | ปุ่มหมดสต็อกถูก disable + ข้อความปะการัง; `addPosLine` ปฏิเสธถ้า `availableFefoQty` ไม่พอ รวมล็อตหมดอายุ; int 3 เคส |
| UI-03 / P2 / ✅ ปิด | คำอธิบายเมนู, helper SOAP และ hint ฟอร์มใช้ตัวเล็ก 11–12px สี stone-400 บนพื้นขาว/ครีม อ่านลำบากเมื่อใช้งานนาน [ภาพห้องตรวจ](ui-review/2026-09-18/12-encounter-reception-role.png); `src/components/staff/ui.tsx:76` | เพิ่มน้ำหนักสีของข้อความที่จำเป็นและขนาดตามลำดับความสำคัญ ตรวจสีข้อความจริงทั้ง normal/disabled และทดสอบ zoom 200%; ข้อนี้เป็นการประเมินจากภาพ ยังไม่ได้ audit contrast ตามมาตรฐานครบทุกคู่สี |
| UI-04 / P2 / ✅ ปิด | ช่องค้นสินค้า POS และช่องสัญญาณชีพใช้ placeholder เป็นชื่อช่อง เมื่อกรอกแล้วชื่อหาย [ภาพ POS](ui-review/2026-09-18/07-pos-selected.png), [ห้องตรวจ](ui-review/2026-09-18/12-encounter-reception-role.png); `pos/desk.tsx:115`, `encounters/[id]/workspace.tsx:485` | เพิ่ม label ที่มองเห็นและผูกกับ input พร้อมหน่วยอุณหภูมิ/ชีพจร/หายใจ ตรวจหลังกรอกค่าแล้วชื่อกับหน่วยยังอยู่ และ accessibility tree มีชื่อช่อง |
| UI-05 / P3 / ✅ ปิด | ห้องตรวจแบ่งซ้ายและขวาคงที่ข้างละ 18rem ทำให้พื้นที่ SOAP แคบ ขณะที่ card ด้านข้างยืดยาวแต่ข้อมูลน้อย สัญญาณชีพอยู่พ้นขอบล่าง [ภาพ](ui-review/2026-09-18/12-encounter-reception-role.png); `workspace.tsx:112` | ให้พื้นที่บันทึกหลักมากขึ้น ย่อข้อมูลสัตว์/ยอดบิลเป็นส่วนที่กะทัดรัด และไม่ยืด card เปล่าตามทั้งแถว เปรียบเทียบภาพ 1280/1440 และมือถือด้วยข้อมูลยาวจริงก่อนเลือก layout |
| UI-06 / P3 / ✅ ปิด | สีแผนกไม่ต่อเนื่อง: ฝากเลี้ยงในเมนูเป็นฟ้า แต่การ์ด dashboard เป็นม่วง; สีกรงแยกประเภทแต่ไม่มีคำอธิบายสี [dashboard](ui-review/2026-09-18/01-dashboard-desktop.png), [ฝากเลี้ยง](ui-review/2026-09-18/08-boarding-desktop.png); `src/components/staff/nav.ts` | กำหนดสีแผนกให้ใช้ร่วมกันทั้งเมนู/การ์ด และแยกจากสีสถานะโดยมีข้อความกำกับ ตรวจ waiting/active/empty/error ไม่ใช้สีอย่างเดียวสื่อความหมาย เป็นข้อเสนอความสม่ำเสมอ ยังไม่มี design spec ที่ทำให้สรุปว่าใช้สีผิดได้ |
| UI-07 / P2 / ✅ ปิด | ทะเบียนยาควบคุมไม่มีรายการยา แต่ยังชวน “เลือกยาและเดือน” ทั้งที่ไม่มีตัวเลือก อีกทั้งคำอธิบายหน้าใช้ศัพท์ ledger [ภาพ](ui-review/2026-09-18/18-controlled-register.png); `inventory/controlled/page.tsx`, `inventory/controlled/desk.tsx` | แยก empty catalog กับยังไม่เลือกเดือน; ตัดคำ ledger; seed PRED5 + ล็อต PRED-2401; HTTP โจเห็น Prednisolone 5 mg |
| UI-08 / P3 / ✅ ปิด | รับสัตว์หลังเลือกสัตว์ยังมีส่วนค้นหา/เพิ่มลูกค้าอยู่เหนือฟอร์มหลัก ทำให้ปุ่มเปิดเคสอยู่ต่ำ; กรูมมิ่งใช้ฟอร์มเต็มความกว้างกับข้อมูลสั้น [รับสัตว์](ui-review/2026-09-18/04-reception-selected.png), [กรูมมิ่ง](ui-review/2026-09-18/10-grooming-desktop.png) | หลังเลือกแล้วแสดงสรุปสัตว์พร้อมปุ่มเปลี่ยน และยุบส่วนค้นหา; จัดฟอร์มกรูมมิ่งให้กระชับเพื่อเหลือพื้นที่คิว ตรวจปุ่มหลักบนจอเตี้ยและมือถือ พื้นที่ว่างจากข้อมูล demo น้อยเพียงอย่างเดียวไม่ถือเป็นข้อผิดพลาด |

**ตรวจต่อเมื่อ Docker พร้อม:** มือถือหน้าห้องตรวจ/POS/ตารางคลัง/เมนู, พอร์ทัลหลัง OTP, focus และ keyboard, วันที่บน native input เทียบกับวันที่ที่แสดง, การพิมพ์ใบเสร็จ/ทะเบียน รวมถึงข้อมูลยาวและ empty/loading/error states ก่อนปิด UI review ทั้งระบบ

### รีวิวคุณภาพโค้ด 2026-09-18 — CQ-01–CQ-07 ปิดแล้ว 2026-09-18

ทุกรายการยังไม่แก้/ยังไม่มอบหมาย; P1 = กระทบความถูกต้องหรือหลักฐานย้อนหลัง ควรแก้ก่อนใช้งานจริง, P2 = ปรับเครื่องมือตรวจและการดูแลโค้ด ไม่ใช่ข้อเสนอ refactor ทั้งระบบ

#### CQ-01 · P1 · Validation/Pharmacy — TypeScript type แทน runtime validation ไม่ได้ · ✅ ปิด

- หลักฐาน: `src/app/(staff)/[branch]/encounters/[id]/actions.ts:72` ส่ง input เข้า `prescribe` ตรง ๆ ไม่มี zod; `src/modules/pharmacy/prescribe.ts:60` สาขากรอก doseAmount ไม่ตรวจค่าบวก/จำนวนวัน เหมือนสาขาคำนวณ mg/kg; การค้น `zod`, `safeParse`, `z.object` ใน src ไม่พบ schema
- ทำซ้ำ: `npx tsx scripts/review-code-quality.ts` → doseAmount `-2`, durationDays `7`, BID สร้างใบสั่งยา totalQtyBase `-28` และข้อความ “กินครั้งละ -2 เม็ด” สำเร็จ ไม่ได้ทดสอบการให้ยาจริง
- ปรับปรุง: ใช้ zod schema ร่วมที่ขอบ client/server ตาม AGENTS §6 และ docs/09; enforce กฎจำนวนยาใน use-case ทุกเส้นทาง เพิ่มเทสค่าติดลบ/ศูนย์/รูปแบบผิดที่ต้องไม่สร้าง Prescription/Outbox; สำรวจ vitals/stock/POS actions ที่รับข้อมูลตรงด้วย

#### CQ-02 · P1 · Transaction — event buffer มีอายุเท่ากับ context แทน transaction · ✅ ปิด

- หลักฐาน: `src/server/context.ts:36,46,51–60` เก็บ pending นอก callback และล้างเฉพาะเส้นทางสำเร็จ
- ทำซ้ำ: ใน context เดิม สร้าง owner + emit แล้ว throw ให้ rollback จากนั้นเรียก tx อ่านข้อมูล → ผล `ownerRows=0` แต่ `eventRows=1`; event ของงานล้มถูก flush โดย tx ถัดไปจริง
- ปรับปรุง: ผูก buffer/emit กับ transaction ที่เป็นเจ้าของ ไม่ใช้ array ร่วมระหว่าง concurrent tx; เทส rollback แล้ว reuse context และ concurrent tx ที่สำเร็จ/ล้มแยกกัน โดย event ต้อง commit/rollback พร้อมข้อมูลของตัวเอง

#### CQ-03 · P1 · Audit — helper มีอยู่แต่ไม่มี use-case เรียก · ✅ ปิด

- หลักฐาน: `src/server/audit.ts:13` ประกาศ writeAuditLog; `rg -n 'writeAuditLog|auditLog\.' src` พบเฉพาะตัว helper (และ probe ของรอบนี้) ไม่พบการเรียกใน use-case; migrations มี trigger ห้ามแก้ AuditLog แต่ไม่ได้สร้าง log ให้ธุรกรรม
- ทำซ้ำ: script สร้าง/ลงนาม SOAP ผ่าน actor พนักงาน → signed สำเร็จ แต่ auditRows `0`; OutboxEvent ไม่ได้บันทึกผู้กระทำ/before/after แทน audit ตาม docs/08 §3
- ปรับปรุง: เชื่อม audit กับ use-case สำคัญที่มีอยู่แล้ว เช่น SOAP/ยา/ออกบิล ใน tx เดียวกัน ระบุ actor/entity/action ตามเอกสาร; เทส log ของงานสำเร็จและไม่เหลือ log เมื่องาน rollback ไม่เพิ่มเพียง helper ใหม่ที่ไม่มีคนเรียก

#### CQ-04 · P2 · Integration tests — fixture ข้ามทั้ง RLS และสิทธิ์พนักงาน · ✅ ปิด

- หลักฐาน: `src/test/clinic-fixture.ts:76–80` สร้าง ctx ด้วย db ที่รับมาและ SYSTEM_ACTOR; billing/pharmacy/boarding เรียก seedMiniClinic(h.migrator) แล้วใช้ f.ctx ทดสอบ use-case ขณะที่ system ข้าม ability checks; แม้เทส encounter ใช้ actor staff ก็ยังส่ง h.migrator
- ผลกระทบ: เทสเหล่านี้พิสูจน์ business/trigger ได้ แต่ไม่พิสูจน์ว่าบทบาทจริงทำรายการได้หรือ RLS ป้องกันเส้นทางนั้น มีชุด RLS แยกอยู่แล้วจึงไม่ใช่การกล่าวว่าไม่มีเทส RLS
- ปรับปรุง: ใช้ migrator เฉพาะ seed และใช้ h.app + actor/permissions จริงเรียก use-case; เพิ่มกรณีไม่มีสิทธิ์/ต่าง tenant สำหรับ workflow สำคัญ โดยไม่ทำซ้ำทุก permutation ที่ไม่มีความเสี่ยง

#### CQ-05 · P2 · Test assertion — assertion VAT ผ่านได้เมื่อ VAT ผิด · ✅ ปิด

- หลักฐาน: `src/modules/billing/invoice.int.test.ts:26` ใช้ `vat + (35000 - vat) === 35000` ซึ่งยังเป็นจริงเมื่อ vat เป็น 0 หรือค่า integer อื่น ไม่ได้พิสูจน์สูตร VAT ตามชื่อเทส
- ปรับปรุง: assert ค่าคาดหวังที่คำนวณอิสระ (fixture นี้ VAT รวมในราคา 35,000 สตางค์ อัตรา 7% → VAT 2,290) และผลรวม InvoiceLine.vatSatang เท่ากับยอด VAT บิล; ทดสอบว่าเปลี่ยนผลคำนวณผิดแล้วเทสแดง ไม่ลบเทสเดิมเพื่อกลบปัญหา

#### CQ-06 · P2 · Architecture/lint — relative import หลบกฎ public API ได้ · ✅ ปิด

- หลักฐาน: `eslint.config.mjs:38` จับเฉพาะรูปแบบ `@/modules/*/*`; script เรียก ESLint.lintText ในบริบท src/modules/billing: import `@/modules/clinical/soap` ได้ no-restricted-imports แต่ `../clinical/soap` ได้ errors `[]`
- ผลกระทบ: กฎที่ AGENTS §6 กำหนดว่าเข้าผ่าน index เท่านั้นยังบังคับได้ไม่ครบ; เป็นช่องว่างเครื่องมือตรวจ ไม่ได้ยืนยันว่ามี relative import ผิดในโค้ดปัจจุบัน
- ปรับปรุง: ตรวจ resolved path ทั้ง alias/relative โดยยังอนุญาต import ภายในโมดูลเดียวกัน; เพิ่มเคสทดสอบกฎ lint สำหรับทั้งสองรูปแบบและ public API ที่ถูกต้อง

#### CQ-07 · P2 · Tests/CI — วันเวลาตายตัวทำให้เทสแดงเอง · ✅ ปิด

- หลักฐาน: `src/modules/boarding/stay.int.test.ts:25–37` เรียก checkInStay ซึ่งใช้ new Date() แต่ expectedOutAt ตายตัว `2026-09-18T10:00:00+07:00` แล้วจึงพยายามแก้ checkInAt ย้อนหลังภายหลัง
- ผลรันจริง: `npm run test:int` วันที่ 18 ก.ย. หลัง 10:00 → เคส “คิดค่ารายวันแบบ idempotent — รันซ้ำยอดเท่าเดิม” ล้มตอนสร้าง stay ด้วย `range lower bound must be less than or equal to range upper bound`; 18 passed / 1 failed, CI เรียกชุดเดียวกัน
- ปรับปรุง: ควบคุมนาฬิกาหรือ seed ช่วงเวลาให้สอดคล้องก่อนเรียก use-case; ยังคง assert ว่าคิดซ้ำไม่เพิ่มยอด สำรวจ `dispense.int.test.ts:21` ที่ใช้ล็อต `2026-10-01` เป็นล็อตใช้ได้ด้วย เพราะจะหมดอายุจริงตามเวลา ห้ามเลื่อนวันไปไกล ๆ อย่างเดียวแล้วถือว่าแก้ถาวร

### Defect จากการตรวจ 2026-09-18 — ปิดแล้ว 2026-09-18

P1 = ควรแก้ก่อนใช้งานจริง
DEF-01–07 เดิมยืนยันด้วย `npx tsx scripts/review-defects.ts`; ปิดด้วยเทส regression ที่แดงได้ถ้าถอยพฤติกรรม

#### DEF-01 · P1 · Pharmacy/Inventory — จ่ายล็อตหมดอายุได้ · ✅ ปิด

- จุดแก้: `src/modules/inventory/fefo.ts:26` กรองเพียง `isQuarantined: false` แล้วเรียง expiry แต่ไม่ตัดล็อตหมดอายุ; ขัด `docs/05` §3
- ทำซ้ำ/ผลจริง: seed ล็อต `EXPIRED` หมดอายุ `2000-01-01` จำนวน 100 แล้วสั่ง/จ่าย 14 → คืนล็อตนี้ 14 หน่วยและสร้างค่าใช้จ่ายสำเร็จ
- เกณฑ์ปิด: ไม่จ่าย/ขายล็อตหมดอายุ; เทสขอบวันหมดอายุตามวันธุรกิจไทย และกรณีมีแต่ของหมดอายุต้อง rollback ทั้งสต็อก/Dispense/ChargeItem

#### DEF-02 · P1 · Clinical/RBAC — สิทธิ์อ่านทะเบียนอ่าน SOAP ได้ · ✅ ปิด

- จุดแก้: `src/modules/clinical/encounter.ts:7` ตรวจ `patient:read` แต่คืน `soapNotes`, addenda และ `priorSoap`; ขัด `docs/08` §2.2 ที่ห้าม receptionist อ่านเวชระเบียน
- ทำซ้ำ/ผลจริง: actor พนักงานมีเพียง `patient:read` เรียก `getEncounterWorkspace` → ได้ assessment `ข้อมูลตรวจเฉพาะแพทย์`
- เกณฑ์ปิด: จำกัดข้อมูล clinical ที่ server ตาม `clinical:read`; หน้าทะเบียน/คิวของ receptionist ยังทำงานได้ แต่ response ต้องไม่มี SOAP/ประวัติที่ไม่มีสิทธิ์ ไม่ใช่แค่ซ่อนใน UI

#### DEF-03 · P1 · Clinical/DB — ล้างวันลงนามแล้วแก้ SOAP ได้ · ✅ ปิด

- จุดแก้: `prisma/migrations/20260917120001_rls_and_constraints/migration.sql:201` ตรวจเฉพาะข้อความ 4 ช่อง ไม่ป้องกันการเปลี่ยน `signed_at`/ตัวผู้ลงนาม และไม่มี trigger ห้าม DELETE บน SoapNote
- ทำซ้ำ/ผลจริง: ลงนาม → ใช้ `app_user` UPDATE `signedAt=null` → `saveSoapDraft` แก้ assessment สำเร็จ; นี่เป็นช่องโหว่ด่าน DB ไม่ได้ยืนยันว่ามีปุ่มล้างลายเซ็นใน UI
- เกณฑ์ปิด: migration ใหม่บังคับ invariant §3 ข้อ 5 รวมการล้าง/เปลี่ยนลายเซ็นและลบ; พิสูจน์ด้วย app_user ว่าแก้ไม่ได้ แต่เพิ่ม addendum ได้

#### DEF-04 · P1 · Billing — ออกบิล/รับเงินซ้ำเมื่อเรียกพร้อมกัน · ✅ ปิด

- จุดแก้: `src/modules/billing/invoice.ts:21` อ่าน OPEN โดยไม่ล็อก; `:115` update ไม่ตรวจสถานะเดิม/จำนวนแถวที่ claim ได้; transaction ใน `src/server/context.ts` ไม่ได้กำหนด serializable
- ทำซ้ำ/ผลจริง: `Promise.allSettled` เรียก `issueInvoiceFromCharges` สอง context สำหรับ chargeIds เดียวกันพร้อม `CASH` → ได้ INV สองเลขและรับเงินทั้งคู่ (รอบแรก 51,800 สตางค์ต่อใบ)
- เกณฑ์ปิด: charge ชุดเดียวสร้าง invoice/payment/การตัดสต็อกได้ครั้งเดียวเมื่อ concurrent/retry; อีกคำขอต้องคืนผลเดิมหรือปฏิเสธอย่างชัดเจน; ตรวจ rollback และเลขเอกสารด้วย

#### DEF-05 · P1 · Billing/DB — ย้อนบิลออกแล้วเป็น DRAFT แล้วแก้ยอดได้ · ✅ ปิด

- จุดแก้: migration SQL เดียวกัน `:165` ปล่อยให้แก้ status และยกเว้นทุกการแก้เมื่อ OLD.status เป็น DRAFT; whitelist ฟิลด์ยังไม่ครอบคลุม snapshot ผู้ขาย/ที่อยู่
- ทำซ้ำ/ผลจริง: `app_user` เปลี่ยนบิล PAID → DRAFT → UPDATE `grandTotalSatang=1` สำเร็จ ทั้งที่มีบรรทัดบิลและเงินรับเดิม; ไม่ได้อ้างว่ามี UI ทำรายการนี้
- เกณฑ์ปิด: migration ใหม่ห้ามย้อนกลับ DRAFT/แก้ snapshot หลังออก; เทสฟิลด์คุ้มครองทั้งหมดและ transition ที่อนุญาตสำหรับรับเงิน/ยกเลิก

#### DEF-06 · P1 · Boarding/Billing — เช็คเอาท์คิดเพิ่มหนึ่งคืน · ✅ ปิด

- จุดแก้: `src/modules/boarding/stays.ts:135` คิดเงินก่อนบันทึก checkOutAt; `:179` จึงรวมวันออกเป็นคืนที่คิดเงินด้วย; ขัด `docs/04` §5.3
- ทำซ้ำ/ผลจริง: เข้าวันที่ 17 ก.ย. ออกเช้า 18 ก.ย. → สร้างค่าห้องวันที่ 17 และ 18 รวม 100,000 สตางค์ แทนหนึ่งคืน 50,000 (ยังไม่ถึงเวลาเช็คเอาท์มาตรฐาน)
- เกณฑ์ปิด: คืนค้างนับ [วันเข้า, วันออก) ส่วนค่าปรับใช้กติกาที่ตั้งไว้; เทสเข้า 17 ออก 20 = 3 คืน และ job ก่อน/หลัง checkout ไม่คิดซ้ำ

#### DEF-07 · P1 · Clinical/RBAC — อ่านเคสข้ามสาขาที่ไม่มีสิทธิ์ได้ · ✅ ปิด

- จุดแก้: `src/modules/clinical/encounter.ts:9` ค้นด้วย id อย่างเดียว และ `ctx.can` ไม่ส่ง resource.branchId; RLS จำกัด tenant ไม่ได้จำกัด branch
- ทำซ้ำ/ผลจริง: context พนักงานได้รับเฉพาะสาขา OTHER พร้อม patient/clinical:read ส่ง encounterId สาขา BKK ใน tenant เดียวกัน → ได้ข้อมูลเคส BKK
- เกณฑ์ปิด: ตรวจสิทธิ์สาขาของ resource ที่โหลดจริง; เพิ่มเทสอนุญาต/ปฏิเสธข้ามสาขา และสำรวจ use-case ที่รับ id ตรง เช่น getInvoice/cancelBooking/dispensePrescription ด้วย (ยังไม่ได้ยืนยันทุกเส้นทาง)

#### DEF-08 · P1 · Auth/Portal — ขอ OTP ใน production สำเร็จแต่ไม่ส่งรหัส · ✅ ปิด

- จุดแก้: `src/app/portal/login/actions.ts:14` และ `src/app/api/auth/otp/route.ts:19` เรียก storeOwnerOtp แล้วคืน ok; มีเพียง devOtp/console ใน non-production ไม่มี SMS provider หรือ enqueue ส่งรหัส
- ทำซ้ำที่ผู้แก้ต้องยืนยัน: production + เบอร์ ACTIVE → ขอ OTP ได้ ok แต่ไม่มีเส้นทางส่งรหัสให้เจ้าของ ทำให้ล็อกอินตามขั้นตอนไม่ได้; รอบนี้ยืนยันจากโค้ด ไม่ได้ส่ง SMS จริง
- เกณฑ์ปิด: เชื่อมช่องทางส่ง OTP และทดสอบการส่งสำเร็จ/ล้มเหลว; ถ้ายังไม่ตั้งค่าต้องไม่แจ้งว่าส่งสำเร็จ และไม่เผยรหัสใน production response/log

#### DEF-09 · P1 · Boarding — คิดราคาและภาษีต่อได้แม้ไม่พบรายการบริการ · ✅ ปิด

- จุดแก้: `src/modules/boarding/stays.ts:117,191,208` fallback ราคา 50,000 และ taxCode VAT7 เมื่อหา service ไม่พบ; ขัด AGENTS §11.1 เรื่องค่าธุรกิจต้องมาจาก DB/ผู้ใช้ ประเด็นนี้คือการข้าม configuration ที่หาย ไม่ใช่การตัดสินว่าบริการต้องเสียภาษีประเภทใด
- เงื่อนไขจากโค้ด: กรงไม่มี dailyRateService และไม่มี BOARD-NIGHT → เช็คอิน/คิดค่าห้องได้ด้วยค่าที่ผู้ใช้ไม่ได้กำหนด
- เกณฑ์ปิด: ขาดรายการบริการ/ราคาที่ตั้งไว้ต้องปฏิเสธพร้อมข้อความให้ตั้งค่า; ทดสอบไม่เกิด charge จาก fallback และใช้ taxCode จาก configuration ที่ได้รับอนุมัติ

#### DEF-10 · P1 · Auth — ไม่มีการจำกัดการขอ/ลอง OTP และล็อกอิน · ✅ ปิด

- จุดแก้: `src/server/auth/otp.ts:44` การตรวจผิดไม่เพิ่ม attempt counter/lockout; request action/route และ staff authorize ใน `src/server/auth/config.ts:87` ไม่มี rate limiter; ขัด `docs/08` §4
- หลักฐานจากโค้ด: OTP ผิดคืน false โดยคงรหัสเดิมจน TTL, ขอใหม่ทับรหัสได้เรื่อย ๆ; ไม่ได้ยิง brute force ในรอบตรวจนี้
- เกณฑ์ปิด: ทดสอบเพดานขอ OTP 3 ครั้ง/15 นาที/เบอร์และ staff login 5 ครั้ง/15 นาที/บัญชีตามเอกสาร พร้อมจำกัด verify OTP; ต้องบังคับร่วมกันทุก endpoint และทุก instance

### 🔜 งานถัดไปทันที

1. [x] ใบลดหนี้ — ลดยอดค้าง คืนสินค้าเข้าล็อต และคืนเงินสดบิลที่จ่ายแล้ว
2. [x] UI-03 ถึง UI-08 ปิดครบแล้ว
3. [x] Playwright e2e เส้นทาง walk-in — แพ็กเกจติดตั้งแล้ว เทสลูกค้าใหม่ผ่าน (ยังไม่จับเวลากับเจ้าหน้าที่จริง)
4. [x] เปิด/ปิดกะเงินสด — รับเงินสดต้องมีกะเปิด ผลต่างต้องผู้จัดการอนุมัติ
5. [ ] รายงานผู้บริหาร / SSE whiteboard จริง (ตอนนี้รีเฟรชหน้า)
6. [ ] Seed ลูกค้าครบ 500 (ตอนนี้ ~80)
7. [ ] จับเวลา walk-in กับเจ้าหน้าที่จริง
8. [ ] รัน worker ค้างกับ Redis
9. [ ] เฟส 3-4 ที่ยังไม่ทำ: LINE, e-Tax, หลายสาขา, onboarding SaaS
10. [x] รายงานทะเบียนยาควบคุม PDF/CSV ตาม [docs/05 §6.1](05-inventory-and-pharmacy.md) — พิมพ์ HTML/CSV แล้ว (ยังต้องให้เภสัชกรยืนยันก่อนยื่นจริง)
11. [ ] เครื่องมือนำเข้าข้อมูล ตาม [docs/11-data-import.md](11-data-import.md) — **ต้องขออนุมัติเพิ่ม `external_ref` + ตาราง `ImportBatch` ก่อน**
12. [ ] คอนโซลผู้ดูแล ระยะ A ตาม [docs/12 §7](12-admin-console.md) — แค็ตตาล็อก + `taxCode` + `TaxProfile` + ผู้ใช้ (ต้องเพิ่ม G3 ก่อน) · เลย์เอาต์และคอมโพเนนต์ตาม [docs/12 §11](12-admin-console.md)
13. [x] i18n ระยะ A ตาม [docs/13 §12](13-i18n.md) — `next-intl`, คุกกี้ `pc_locale`, สลับภาษาที่ login / หน้าหลัก / เคาน์เตอร์ · ระยะ B ยังต้องย้ายข้อความหน้าที่เหลือและเปลี่ยน `BusinessError` เป็นรหัส

**เฟส 0 ที่ยังไม่จบ (ให้ AI ตัวถัดไปต่อจากตรงนี้ได้)**
1. [x] `package.json` + Next.js 15 + TypeScript strict + Tailwind + shadcn/ui (ปุ่มอย่างเดียว ยังไม่มีชุดคอมโพเนนต์ครบ)
2. [x] ESLint บังคับขอบเขตโมดูล (`no-restricted-imports` ใน `src/modules/**`)
3. [x] `docker-compose.yml`
4. [x] `prisma migrate deploy` รวม RLS — **พิสูจน์กับ PostgreSQL 16 จริงแล้ว**
5. [x] `AppContext` + `withTenant` (ไม่ได้ห่อทุก query เป็น transaction ตามตัวอย่างใน docs/01 เพราะช้า — ใช้ `ctx.tx` เป็นทางหลัก)
6. [x] เทส RLS ด้วย testcontainers
7. [x] Auth.js สองเส้นทาง + หน้า login — ล็อกอินพนักงานตรวจด้วย HTTP จริงแล้ว
8. [x] `AuditLog` helper + `drainOutbox` — ⚠️ ยังไม่ได้รัน worker ค้างกับ Redis
9. [x] ยูทิลิตี้เงิน/วันที่/`bahtText`/`DocumentSequence`
10. [x] CI workflow — ⚠️ ยังไม่เห็นผลรันบน GitHub
11. [x] หน้า login พนักงาน + ขอ OTP เจ้าของสัตว์
12. [x] middleware — localhost ใช้ `DEV_TENANT_SLUG=demo`; subdomain ใช้ slug จริง
13. [x] Playwright (`npm run test:e2e` — เส้น walk-in ลูกค้าใหม่)
14. [x] seed คลินิกตัวอย่าง (นุ่น, หมอเอก, แพร/ข้าวปุ้น + เจ้าของอีก 20 คน)

**เส้นทาง B — prototype หน้าเช็คอิน**
1. [x] Next.js + Prisma + Postgres ในเครื่อง
2. [ ] Seed ข้อมูลปลอม 500/800 — ตอนนี้มีตัวอย่าง ~20 รายเพื่อให้หน้าใช้งานได้ (ยังไม่ถึง 500)
3. [x] หน้าค้นหาช่องเดียว
4. [x] ฟอร์มสร้างลูกค้าใหม่ 4 ช่อง
5. [x] เช็คอิน → Encounter + น้ำหนัก
6. [ ] **จับเวลากับเจ้าหน้าที่จริง: เปิดเคส walk-in ต้องเสร็จใน 60 วินาที**

> รากฐานพร้อมแล้ว งานที่มีคุณค่าต่อคลินิกคือหน้าเช็คอิน
> (ดู [docs/10-roadmap.md §10](10-roadmap.md))

### ⏳ หลังจากนั้น

ตามลำดับเฟสใน [docs/10-roadmap.md](10-roadmap.md) — เฟส 1 (MVP) → เฟส 2 (ฝากเลี้ยง+
กรูมมิ่ง+ภาษีเต็มรูป) → เฟส 3 (พอร์ทัล+แจ้งเตือน) → เฟส 4 (หลายสาขา+SaaS)

---

## 3. คำถามที่รอคำตอบจากมนุษย์

| # | คำถาม | รอใคร | บล็อกอะไร | สถานะ |
| --- | --- | --- | --- | --- |
| Q1 | เริ่มเส้นทาง A หรือ B? | ผู้ใช้ | งานถัดไปทั้งหมด | ✅ ตอบแล้ว: ทำตามเอกสาร = เฟส 0 (A) ก่อน แล้วค่อยหน้าเช็คอิน (B) |
| Q2 | บริการสัตวแพทย์เสีย VAT หรือไม่ แต่ละรายการควรตั้ง `taxCode` เป็นอะไร | ผู้ทำบัญชีของคลินิก | seed แค็ตตาล็อกบริการ, เทสการออกใบกำกับภาษี | ✅ ตอบแล้ว 2026-09-18 (ผู้ใช้): **เสีย VAT** → `ServiceItem` ทุกหมวดตั้งต้น `VAT7` ดู [docs/06 §6.2](06-billing-pos-and-tax.md) — ส่วนสินค้ายังค้างที่ Q6 |
| Q3 | แบบฟอร์มรายงานทะเบียนยาควบคุมปัจจุบันหน้าตาอย่างไร | เภสัชกร | รายงานยาควบคุม (เฟส 2) | ✅ ตอบแล้ว 2026-09-18 (ผู้ใช้): ให้ออกแบบเองแบบเรียบง่าย → รูปแบบอยู่ [docs/05 §6.1](05-inventory-and-pharmacy.md) ยังต้องให้เภสัชกรยืนยันก่อนใช้ยื่นจริง |
| Q4 | คลินิกนำร่องคือที่ไหน มีข้อมูลเดิมให้นำเข้าไหม | ผู้ใช้ | เครื่องมือนำเข้าข้อมูล | ✅ ตอบแล้ว 2026-09-18 (ผู้ใช้): **ไม่มีข้อมูลเดิม** แต่ยังต้องการเครื่องมือนำเข้า → ข้อกำหนดอยู่ [docs/11-data-import.md](11-data-import.md) |
| Q5 | ต้องการแจ้งเตือนผ่าน LINE ด้วยไหม (ตอนถามครั้งแรกไม่ได้เลือก) | ผู้ใช้ | โมดูลแจ้งเตือน (เฟส 3) | 🟡 ยังไม่ทำ — ผู้ใช้ยืนยัน 2026-09-18 ว่ายังไม่เชื่อม LINE |
| Q6 | สินค้าที่ขาย (ยาสำหรับสัตว์ / อาหารสัตว์) เข้าข่ายยกเว้น VAT ตามประมวลรัษฎากร ม.81(1) หรือไม่ | ผู้ทำบัญชีของคลินิก | ตั้ง `taxCode` ของ `Product` ตอน onboarding, เทสใบกำกับที่มีทั้งบรรทัด VAT และยกเว้นปนกัน | 🔴 รอตอบ — ระหว่างนี้ใช้ `VAT7` ชั่วคราว ห้าม AI ตัดสินเอง ([AGENTS.md §8](../AGENTS.md)) |
| Q7 | ต้องการราคาต่อสาขา (`PriceOverride`) ไหม — [docs/05 §7](05-inventory-and-pharmacy.md) อ้างถึงแต่ยังไม่มีในสคีมา | ผู้ใช้ | หน้าแค็ตตาล็อก ADM-06/ADM-07 และความตรงกันของเอกสารกับโค้ด | 🟡 รอตอบ |
| Q8 | ใช้ `next-intl` หรือเขียนคลังข้อความเอง — เพิ่ม dependency ในสแต็ก ([docs/13 §3.4](13-i18n.md)) | ผู้ใช้ | งาน i18n ระยะ A ทั้งหมด | ✅ ตอบแล้ว 2026-09-25: ใช้ `next-intl` ระยะ A สลับภาษาได้ที่ login, หน้าหลัก, เคาน์เตอร์ และเมนู ระยะ B–D ยังไม่ทำ |
| Q9 | ใบกำกับภาษีเต็มรูปใส่ภาษาอังกฤษคู่ได้แค่ไหน ส่วนใดต้องไทยล้วน | ผู้ใช้ | เอกสารพิมพ์สองภาษา (i18n ระยะ C) | ✅ ตอบแล้ว 2026-09-25: ป้ายทุกตัวมีภาษาที่สองคู่กับไทย ค่าที่ไม่ใช่ป้าย (ชื่อคน ชื่อสัตว์ ตัวเลข) ไม่แปลเป็นป้าย จำนวนเงินตัวอักษรไทยยังเป็นบรรทัดหลัก |
| Q10 | ใครสลับภาษาในพอร์ทัลได้ | ผู้ใช้ | พอร์ทัลระยะ D | ✅ ตอบแล้ว 2026-09-25: ผู้ใช้ทุกคนที่เข้าใช้งาน ทั้งพนักงานและเจ้าของสัตว์ |
| Q11 | รองรับภาษาที่สามอย่างไร | ผู้ใช้ | วิธีเก็บคำแปลแค็ตตาล็อก | ✅ ตอบแล้ว 2026-09-25: นำเข้าคลังข้อความและแถวคำแปลได้ ไม่เพิ่มคอลัมน์ต่อภาษา |

**เมื่อได้คำตอบข้อไหน ให้อัปเดตสถานะที่นี่ทันที และบันทึกคำตอบลงหัวข้อ 5 (บันทึกการตัดสินใจ)**

---

## 4. ความเสี่ยงที่ยังเปิดอยู่

| ความเสี่ยง | สถานะ |
| --- | --- |
| SQL RLS/trigger ยังไม่เคยรันกับ PostgreSQL จริง | ✅ ปิดแล้ว — `migrate deploy` + testcontainers ผ่าน |
| สคีมายังไม่มีสัตวแพทย์จริงรีวิว | 🟡 ฟิลด์ในเวชระเบียนอาจขาดหรือเกิน |
| Auth session เป็น JWT ไม่ได้เก็บใน DB | 🟡 สคีมายังไม่มีตาราง Session ตามที่ docs/01 ระบุ — อย่าเพิ่มตารางโดยไม่ถาม |
| `mfaSecret` ที่เก็บก่อนเปิดใช้การเข้ารหัส | 🟡 ระบบอัปเกรด Base32 เป็น AES-256-GCM เมื่อยืนยัน TOTP สำเร็จและมีคีย์ บัญชีที่ยังไม่ล็อกอินจะเก็บค่าเดิม |
| SEC-06 จ่ายยาควบคุมยังไม่บังคับพยานคนละคนและใบอนุญาตผู้สั่ง | ✅ ปิด 2026-12-07 — พยานคนละคนยืนยันด้วยรหัสผ่าน + ผู้สั่งต้องมี licenseNo บังคับทั้งใน `pharmacy/controlled-witness.ts` และ trigger `log_controlled_drug` |
| SEC-16 เว็บใช้ credential ของ migrator โหลดข้อมูลล็อกอิน | 🟡 เปิด — ต้องแยก DB role สำหรับ auth ก่อนขึ้น production |
| e2e เขียนลงฐานเดโม | 🟡 บิล/เคส `E2E-*` สะสมในฐานเดโมทุกครั้งที่รัน |
| Prisma client extension ห่อทุก query เป็น transaction | 🟡 ไม่ได้ทำตามตัวอย่างใน docs/01 — ใช้ `ctx.tx` แทน เพราะห่อทุก query จะช้า |

---

## 5. บันทึกการตัดสินใจ (Decision log)

บันทึกเฉพาะการตัดสินใจที่**เปลี่ยนทิศทางงาน** พร้อมเหตุผล — ไม่ใช่ทุกอย่างที่ทำ

| วันที่ | การตัดสินใจ | เหตุผล | ใครตัดสิน |
| --- | --- | --- | --- |
| 2026-09-17 | ใช้ Next.js + PostgreSQL | ผู้ใช้เลือกจากตัวเลือก 4 แบบ | ผู้ใช้ |
| 2026-12-07 | UI แบบแน่นเต็มจอ ฟอร์มสร้าง/แก้/ลบอยู่ในกล่องโต้ตอบ ไม่เพิ่ม dependency (ใช้ `<dialog>` native) | ผู้ใช้ต้องการพื้นที่ใช้สอยคุ้มค่าและใช้งานจริง | ผู้ใช้ + AI |
| 2026-12-07 | คำอธิบายเมนูย้ายไปเป็น tooltip ใช้หัวกลุ่มเมนูบอกบริบทแทน | เมนู 14 รายการพร้อมคำอธิบายสูงเกินจอ 800px | AI |
| 2026-09-17 | ทำเป็น multi-tenant SaaS ไม่ใช่ระบบคลินิกเดียว | ผู้ใช้เลือก — ตั้งใจขายเป็นบริการให้หลายคลินิก | ผู้ใช้ |
| 2026-09-17 | Shared DB + RLS (ไม่ใช่ DB/schema แยกต่อ tenant) | ต้นทุนต่ำ, migrate ครั้งเดียว, ปลอดภัยพอเมื่อบังคับที่ชั้น DB | AI (เสนอ) |
| 2026-09-17 | `ChargeItem` เป็นจุดรวมเงินจากทุกโมดูล | ต้องออกบิลใบเดียวจากหลายบริการได้ (US-12) | AI (เสนอ) |
| 2026-09-17 | แยก Prescription / Dispense / MedAdmin | รองรับจ่ายไม่ครบ, คืนยา, MAR ผู้ป่วยใน | AI (เสนอ) |
| 2026-09-17 | สต็อกเป็น append-only ledger + trigger ห้ามติดลบ | กัน race condition และตรวจย้อนหลังได้ | AI (เสนอ) |
| 2026-09-17 | `taxCode` ตั้งได้รายรายการ ไม่ฝังสมมติฐาน VAT ในโค้ด | เรื่องภาษีต้องให้ผู้ทำบัญชีตัดสิน ไม่ใช่ผู้พัฒนา | AI (เสนอ) |
| 2026-09-17 | `AGENTS.md` เป็นไฟล์บริบทหลัก ไฟล์เฉพาะเครื่องมือชี้มาที่เดียว | ผู้ใช้ต้องการเปลี่ยน AI ตัวไหนก็ทำงานต่อได้ | ผู้ใช้ |
| 2026-09-17 | GitHub repo ชื่อ `petcare-clinic` (`yutinfo/petcare-clinic`) | ผู้ใช้สร้าง remote นี้ | ผู้ใช้ |
| 2026-09-17 | เริ่มเฟส 0 (เส้นทาง A) ก่อน prototype หน้าเช็คอิน | ผู้ใช้สั่งให้ทำตามเอกสาร และจะมี AI หลายตัวช่วยกัน | ผู้ใช้ |
| 2026-09-17 | ย้าย SQL RLS จาก `prisma/migrations/manual/` เป็น migration ที่สอง | Prisma ถือทุกโฟลเดอร์ใต้ `migrations/` เป็น migration ทำให้ `migrate deploy` พัง | AI |
| 2026-09-17 | รูป MinIO ใช้ `quay.io/minio/minio` | `minio/minio` บน Docker Hub ถูกปฏิเสธตอน pull | AI |
| 2026-09-17 | localhost ใช้ `DEV_TENANT_SLUG=demo` แทน subdomain | เครื่องพัฒนาไม่มี `demo.petcare.app` | AI |
| 2026-09-18 | เพิ่ม §11 ห้ามผลิต AI Slop พร้อมเช็กลิสต์ก่อนส่งงาน | ผู้ใช้สั่ง — ต้องการกติกาที่ใช้จริงได้ ไม่ใช่คำแนะนำลอย ๆ | ผู้ใช้ |
| 2026-09-18 | บริการสัตวแพทย์เสีย VAT — `ServiceItem` ทุกหมวดตั้งต้น `VAT7` | ผู้ใช้ตอบ Q2 | ผู้ใช้ |
| 2026-09-18 | ทะเบียนยาควบคุมใช้แบบภายในเรียบง่าย 1 ยา × 1 สาขา × 1 เดือน | ผู้ใช้ตอบ Q3 ว่าให้ออกแบบเอง เน้นเรียบง่าย (ยังต้องให้เภสัชกรยืนยันก่อนยื่นจริง) | ผู้ใช้ (AI ออกแบบ) |
| 2026-09-18 | ไม่มีข้อมูลเดิมให้ย้ายระบบ — เครื่องมือนำเข้าทำเพื่อ onboarding คลินิกใหม่ | ผู้ใช้ตอบ Q4 | ผู้ใช้ |
| 2026-09-18 | คอนโซลผู้ดูแลอยู่ใต้ `(staff)/[branch]/settings/` ไม่แยก route group ใหม่ | เซสชันพนักงานผูกสาขาอยู่แล้ว แยกกลุ่มใหม่ต้องทำ tenancy ซ้ำโดยไม่ได้ประโยชน์ — ชดเชยด้วยป้าย "มีผลทุกสาขา/เฉพาะสาขานี้" | AI (เสนอ) |
| 2026-09-18 | ยังไม่เชื่อมแจ้งเตือน LINE | ผู้ใช้ยืนยันว่า Q5 ยังไม่ทำ | ผู้ใช้ |
| 2026-09-25 | i18n ใช้ `next-intl` และคุกกี้ `pc_locale` ภาษาเริ่มต้นยังเป็นไทย | ผู้ใช้สั่งทำ Q8 และเอกสารแนะนำทางเลือก A | ผู้ใช้ |
| 2026-09-25 | ใบกำกับภาษีเต็มรูป: ป้ายทุกตัวมีภาษาที่สองคู่กับไทย | ผู้ใช้ตอบ Q9 | ผู้ใช้ |
| 2026-09-25 | ผู้ใช้ทุกคนที่เข้าใช้งานสลับภาษาเองได้ | ผู้ใช้ตอบ Q10 | ผู้ใช้ |
| 2026-09-25 | ภาษาเพิ่มเข้าระบบด้วยการนำเข้า ไม่เพิ่มคอลัมน์ต่อภาษา | ผู้ใช้ตอบ Q11 | ผู้ใช้ |

---

## 6. วิธีอัปเดตไฟล์นี้

เมื่อทำงานเสร็จหนึ่งชิ้น:

1. เพิ่มแถวในหัวข้อ **1. ทำเสร็จแล้ว** ระบุวันที่ ไฟล์ที่แตะ และ**สถานะการตรวจสอบจริง**
   (เขียนเสร็จ ≠ ทดสอบแล้ว — ให้แยกให้ชัด)
2. ติ๊ก checkbox ในหัวข้อ **2. คิวงาน** และเพิ่มงานใหม่ที่ค้นพบระหว่างทาง
3. ถ้าเจอคำถามที่ต้องให้มนุษย์ตอบ → เพิ่มในหัวข้อ **3**
4. ถ้าตัดสินใจอะไรที่เปลี่ยนทิศทาง → เพิ่มในหัวข้อ **5** พร้อมเหตุผล
5. อัปเดต **อัปเดตล่าสุด / เฟสปัจจุบัน / สถานะ** ที่หัวไฟล์

**อย่าลบประวัติเก่า** — ย้ายลงล่างหรือย่อได้ แต่บันทึกการตัดสินใจต้องอยู่ครบ
เพราะคนที่มาทีหลังจะถามเสมอว่า "ทำไมถึงทำแบบนี้"
