import { Wrench } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableBulkApply">Enable Bulk Apply</Label>
              <p className="text-sm text-muted-foreground">Allow bulk application of SEO changes</p>
            </div>
            <Switch
              id="enableBulkApply"
              checked={data?.enableBulkApply ?? true}
              onCheckedChange={(checked) => setData({ ...data, enableBulkApply: checked })}
              data-testid="switch-enable-bulk"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="dryRunDefault">Dry Run by Default</Label>
              <p className="text-sm text-muted-foreground">Preview changes before applying</p>
            </div>
            <Switch
              id="dryRunDefault"
              checked={data?.dryRunDefault ?? true}
              onCheckedChange={(checked) => setData({ ...data, dryRunDefault: checked })}
              data-testid="switch-dry-run"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
