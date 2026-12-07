import { notFound } from "next/navigation";
import { getEncounterWorkspace } from "@/modules/clinical";
import { BusinessError } from "@/modules/shared";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { EncounterWorkspace } from "./workspace";

export default async function EncounterPage({
  params,
}: {
  params: Promise<{ branch: string; id: string }>;
}) {
  const { branch, id } = await params;
  if (id.length < 20) notFound();
  const data = await loadOrLogin(async () => {
    try {
      const ctx = await getStaffContext(branch);
      return await getEncounterWorkspace(ctx, id);
    } catch (err) {
      if (err instanceof BusinessError && err.message.includes("ไม่พบ")) notFound();
      throw err;
    }
  });
  return <EncounterWorkspace branch={branch} data={data} />;
}
