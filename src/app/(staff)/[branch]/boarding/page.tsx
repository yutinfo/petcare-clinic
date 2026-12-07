import { PageHeader } from "@/components/staff/ui";
import { listKennelBoard } from "@/modules/boarding";
import { buildAbility } from "@/server/policy/ability";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { KennelMap } from "./map";

export default async function BoardingPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const { kennels, canWaiveVaccine } = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    return {
      kennels: await listKennelBoard(ctx),
      canWaiveVaccine: buildAbility(ctx.actor).can("boarding:waive_vaccine", ctx),
    };
  });
  const occupied = kennels.filter((k) => k.stay).length;
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ฝากเลี้ยง"
        title="ผังกรง"
        description={`ใช้อยู่ ${occupied} จาก ${kennels.length} กรง · กดกรงว่างเพื่อรับฝาก กดกรงที่มีสัตว์เพื่อบันทึกดูแลหรือเช็คเอาท์`}
      />
      <KennelMap branch={branch} kennels={kennels} canWaiveVaccine={canWaiveVaccine} />
    </div>
  );
}
