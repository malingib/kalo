import SettingsHeader from "@kalo/features/settings/appDir/SettingsHeader";
import { _generateMetadata } from "app/_utils";
import TenantLifecycleView from "@kalo/web/modules/settings/admin/tenant-lifecycle-view";

export const generateMetadata = async () =>
  await _generateMetadata(
    () => "Tenant lifecycle",
    () => "Review and manage organisation suspension, restoration and archival.",
    undefined,
    undefined,
    "/settings/admin/tenants"
  );

export default function TenantLifecyclePage() {
  return (
    <SettingsHeader
      title="Tenant lifecycle"
      description="Manage organisation access, suspension, restoration and archival."
    >
      <TenantLifecycleView />
    </SettingsHeader>
  );
}
