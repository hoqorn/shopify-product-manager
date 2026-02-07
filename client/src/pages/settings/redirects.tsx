import { ArrowRightLeft } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle } from '@carbon/react';

export default function RedirectsSettings() {
  return (
    <SettingsPageLayout
      section="redirects"
      title="Redirects"
      description="Configure redirect manager settings"
      icon={<ArrowRightLeft className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="space-y-4">
            <Toggle
              id="enableRedirectManager"
              labelText="Enable Redirect Manager"
              labelA="Off"
              labelB="On"
              toggled={data?.enableRedirectManager ?? true}
              onToggle={(checked: boolean) => setData({ ...data, enableRedirectManager: checked })}
              data-testid="switch-enable-redirects"
            />
            <p className="text-sm text-secondary">Allow managing URL redirects</p>

            <Toggle
              id="allowBulkUpload"
              labelText="Allow Bulk Upload"
              labelA="Off"
              labelB="On"
              toggled={data?.allowBulkUpload ?? true}
              onToggle={(checked: boolean) => setData({ ...data, allowBulkUpload: checked })}
              data-testid="switch-bulk-upload"
            />
            <p className="text-sm text-secondary">Enable CSV import for redirects</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
