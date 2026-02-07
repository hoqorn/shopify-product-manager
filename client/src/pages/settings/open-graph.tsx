import { Share2 } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle } from '@carbon/react';

export default function OpenGraphSettings() {
  return (
    <SettingsPageLayout
      section="openGraph"
      title="Open Graph"
      description="Configure social sharing settings"
      icon={<Share2 className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <Toggle
            id="enableOgTags"
            labelText="Enable Open Graph Tags"
            labelA="Off"
            labelB="On"
            toggled={data?.enableOgTags ?? true}
            onToggle={(checked: boolean) => setData({ ...data, enableOgTags: checked })}
            data-testid="switch-enable-og"
          />
          <p className="text-sm text-secondary">Add OG meta tags for social sharing</p>

          <TextInput
            id="ogTitleTemplate"
            labelText="OG Title Template"
            value={data?.ogTitleTemplate || ""}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, ogTitleTemplate: e.target.value })}
            placeholder="{{title}}"
            data-testid="input-og-title"
          />

          <TextInput
            id="ogDescTemplate"
            labelText="OG Description Template"
            value={data?.ogDescTemplate || ""}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, ogDescTemplate: e.target.value })}
            placeholder="{{shortDescription}}"
            data-testid="input-og-desc"
          />

          <Toggle
            id="twitterCards"
            labelText="Enable Twitter Cards"
            labelA="Off"
            labelB="On"
            toggled={data?.twitterCards ?? true}
            onToggle={(checked: boolean) => setData({ ...data, twitterCards: checked })}
            data-testid="switch-twitter-cards"
          />
          <p className="text-sm text-secondary">Add Twitter card meta tags</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
