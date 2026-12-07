import { PageHeader } from "@/components/staff/ui";
import { ForbiddenScreen } from "@/components/staff/forbidden";
import { listPendingPrescriptions, listWitnessCandidates } from "@/modules/pharmacy";
import { ForbiddenError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { PharmacyQueue } from "./queue";

export default async function PharmacyPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const result = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      const [rows, witnesses] = await Promise.all([
        listPendingPrescriptions(ctx),
        listWitnessCandidates(ctx),
      ]);
      return { ok: true as const, rows, witnesses };
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return { ok: false as const };
      }
      throw err;
    }
  });
  if (!result.ok) {
    return (
      <ForbiddenScreen
        title="ห้องยา"
        hint="บัญชีนี้ยังไม่มีสิทธิ์จ่ายยา — ขอสิทธิ์จากผู้จัดการคลินิก"
      />
    );
  }
  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHeader
          eyebrow="ห้องยา"
          title="คิวจ่ายยา"
          description="กดจ่ายยาแล้วระบบตัดล็อตที่หมดอายุก่อน พร้อมตั้งค่าใช้จ่ายในบิลเคส"
        />
      </div>
      <PharmacyQueue branch={branch} rows={result.rows} witnesses={result.witnesses} />
    </div>
  );
}
