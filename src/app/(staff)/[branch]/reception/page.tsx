import { listWaitingEncounters } from "@/modules/clinical";
import { listSpecies } from "@/modules/crm";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { ReceptionDesk } from "./reception-desk";

export default async function ReceptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ branch: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { branch } = await params;
  const { q } = await searchParams;
  const { species, waiting } = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    const [species, waiting] = await Promise.all([listSpecies(ctx), listWaitingEncounters(ctx)]);
    return { species, waiting };
  });
  return (
    <ReceptionDesk
      branch={branch}
      species={species}
      initialWaiting={waiting}
      initialQuery={q ?? ""}
    />
  );
}
