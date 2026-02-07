import { LinkIcon } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle, TextArea } from '@carbon/react';

export default function InternalLinkingSettings() {
  return (
    <SettingsPageLayout
      section="internalLinking"
      title="Internal Linking"
      description="Configure automatic internal linking"
      icon={<LinkIcon className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <Toggle
            id="enableAutoLinks"
            labelText="Enable Auto Links"
            labelA="Off"
            labelB="On"
            toggled={data?.enableAutoLinks ?? false}
            onToggle={(checked: boolean) => setData({ ...data, enableAutoLinks: checked })}
            data-testid="switch-enable-auto-links"
          />
          <p className="text-sm text-secondary">Automatically link keywords to pages</p>

          <TextInput
            id="maxLinksPerPage"
            labelText="Max Links per Page"
            type="number"
            value={String(data?.maxLinksPerPage || 5)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxLinksPerPage: parseInt(e.target.value) || 5 })}
            data-testid="input-max-links"
          />

          <div>
            <TextArea
              id="keywordToUrlMap"
              labelText="Keyword to URL Map"
              value={data?.keywordToUrlMap || ""}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setData({ ...data, keywordToUrlMap: e.target.value })}
              placeholder={"running shoes|/collections/running\nsneakers|/collections/sneakers"}
              rows={6}
              data-testid="textarea-keyword-map"
            />
            <p className="text-sm text-secondary mt-1">One mapping per line: keyword|url</p>
          </div>

          <Toggle
            id="avoidSelfLinks"
            labelText="Avoid Self Links"
            labelA="Off"
            labelB="On"
            toggled={data?.avoidSelfLinks ?? true}
            onToggle={(checked: boolean) => setData({ ...data, avoidSelfLinks: checked })}
            data-testid="switch-avoid-self-links"
          />
          <p className="text-sm text-secondary">Prevent linking to the current page</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
