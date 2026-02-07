import { Wrench } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle } from '@carbon/react';

export default function BulkToolsSettings() {
  return (
    <SettingsPageLayout
      section="bulkTools"
      title="Bulk Tools"
      description="Configure bulk operation settings"
      icon={<Wrench className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <Toggle
            id="enableBulkApply"
            labelText="Enable Bulk Apply"
            labelA="Off"
            labelB="On"
            toggled={data?.enableBulkApply ?? true}
            onToggle={(checked: boolean) => setData({ ...data, enableBulkApply: checked })}
            data-testid="switch-enable-bulk"
          />
          <p className="text-sm text-secondary">Allow bulk application of SEO changes</p>

          <Toggle
            id="dryRunDefault"
            labelText="Dry Run by Default"
            labelA="Off"
            labelB="On"
            toggled={data?.dryRunDefault ?? true}
            onToggle={(checked: boolean) => setData({ ...data, dryRunDefault: checked })}
            data-testid="switch-dry-run"
          />
          <p className="text-sm text-secondary">Preview changes before applying</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
