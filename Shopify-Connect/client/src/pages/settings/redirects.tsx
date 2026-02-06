import { ArrowRightLeft } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="enableRedirectManager">Enable Redirect Manager</Label>
                <p className="text-sm text-muted-foreground">Allow managing URL redirects</p>
              </div>
              <Switch
                id="enableRedirectManager"
                checked={data?.enableRedirectManager ?? true}
                onCheckedChange={(checked) => setData({ ...data, enableRedirectManager: checked })}
                data-testid="switch-enable-redirects"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="allowBulkUpload">Allow Bulk Upload</Label>
                <p className="text-sm text-muted-foreground">Enable CSV import for redirects</p>
              </div>
              <Switch
                id="allowBulkUpload"
                checked={data?.allowBulkUpload ?? true}
                onCheckedChange={(checked) => setData({ ...data, allowBulkUpload: checked })}
                data-testid="switch-bulk-upload"
              />
            </div>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
