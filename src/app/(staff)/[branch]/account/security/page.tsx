import { getMfaStatus } from "@/server/auth/mfa";
import { getStaffContext, loadOrLogin } from "@/server/staff-context";
import { SecurityPanel } from "./security-panel";

export default async function AccountSecurityPage({
  params,
}: {
  params: Promise<{ branch: string }>;
}) {
  const { branch } = await params;
  const status = await loadOrLogin(async () => {
    const ctx = await getStaffContext(branch);
    return getMfaStatus(ctx.actor.userId);
  });

  return (
    <SecurityPanel
      branch={branch}
      email={status.email}
      initialEnabled={status.enabled}
      initialEnabledAt={status.enabledAt ? status.enabledAt.toISOString() : null}
      initialRemainingCodes={status.remainingRecoveryCodes}
    />
  );
}
