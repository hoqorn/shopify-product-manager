import { Plug } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function IntegrationsSettings() {
  return (
    <SettingsPageLayout
      section="integrations"
      title="Integrations"
      description="Configure third-party integrations"
      icon={<Plug className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableGscLinks">Enable GSC Links</Label>
              <p className="text-sm text-muted-foreground">Show Google Search Console links</p>
            </div>
            <Switch
              id="enableGscLinks"
              checked={data?.enableGscLinks ?? false}
              onCheckedChange={(checked) => setData({ ...data, enableGscLinks: checked })}
              data-testid="switch-gsc-links"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableAnalyticsEvents">Enable Analytics Events</Label>
              <p className="text-sm text-muted-foreground">Track SEO changes in analytics</p>
            </div>
            <Switch
              id="enableAnalyticsEvents"
              checked={data?.enableAnalyticsEvents ?? false}
              onCheckedChange={(checked) => setData({ ...data, enableAnalyticsEvents: checked })}
              data-testid="switch-analytics-events"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
