import { History } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableChangeLogs">Enable Change Logs</Label>
              <p className="text-sm text-muted-foreground">Track all SEO changes made to products</p>
            </div>
            <Switch
              id="enableChangeLogs"
              checked={data?.enableChangeLogs ?? true}
              onCheckedChange={(checked) => setData({ ...data, enableChangeLogs: checked })}
              data-testid="switch-enable-logs"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
