import { listBookingsForDay } from "@/modules/scheduling";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { AppointmentDesk } from "./desk";

export default async function AppointmentsPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  const rows = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    return listBookingsForDay(ctx);
  });
  return <AppointmentDesk branch={branch} rows={rows} />;
}
