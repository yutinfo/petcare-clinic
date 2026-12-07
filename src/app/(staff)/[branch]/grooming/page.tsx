import { listGroomingQueue } from "@/modules/grooming";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { GroomingDesk } from "./desk";

export default async function GroomingPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const rows = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    return listGroomingQueue(ctx);
  });
  return <GroomingDesk branch={branch} rows={rows} />;
}
