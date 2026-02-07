import { Plug } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle } from '@carbon/react';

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
          <Toggle
            id="enableGscLinks"
            labelText="Enable GSC Links"
            labelA="Off"
            labelB="On"
            toggled={data?.enableGscLinks ?? false}
            onToggle={(checked: boolean) => setData({ ...data, enableGscLinks: checked })}
            data-testid="switch-gsc-links"
          />
          <p className="text-sm text-secondary">Show Google Search Console links</p>

          <Toggle
            id="enableAnalyticsEvents"
            labelText="Enable Analytics Events"
            labelA="Off"
            labelB="On"
            toggled={data?.enableAnalyticsEvents ?? false}
            onToggle={(checked: boolean) => setData({ ...data, enableAnalyticsEvents: checked })}
            data-testid="switch-analytics-events"
          />
          <p className="text-sm text-secondary">Track SEO changes in analytics</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
