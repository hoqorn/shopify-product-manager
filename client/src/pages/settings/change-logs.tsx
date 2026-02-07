import { History } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle } from '@carbon/react';

export default function ChangeLogsSettings() {
  return (
    <SettingsPageLayout
      section="changeLogs"
      title="Change Logs"
      description="Configure change tracking settings"
      icon={<History className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <Toggle
            id="enableChangeLogs"
            labelText="Enable Change Logs"
            labelA="Off"
            labelB="On"
            toggled={data?.enableChangeLogs ?? true}
            onToggle={(checked: boolean) => setData({ ...data, enableChangeLogs: checked })}
            data-testid="switch-enable-logs"
          />
          <p className="text-sm text-secondary">Track all SEO changes made to products</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
