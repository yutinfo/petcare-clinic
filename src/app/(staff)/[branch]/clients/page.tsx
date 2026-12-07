import { PageHeader } from "@/components/staff/ui";
import { searchClients } from "@/modules/crm";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { ClientSearch } from "./search";

export default async function ClientsPage({
  params,
  searchParams,
}: {
  params: Promise<{ branch: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { branch } = await params;
  const { q } = await searchParams;
  const hits = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    return q && q.length >= 2 ? searchClients(ctx, q) : [];
  });
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ทะเบียน"
        title="ลูกค้าและสัตว์เลี้ยง"
        description="ค้นแล้วเปิดการ์ดลูกค้าเพื่อดูสัตว์ ใบเสร็จ หรือไปเปิดเคส"
      />
      <ClientSearch branch={branch} initialQuery={q ?? ""} hits={hits} />
    </div>
  );
}
