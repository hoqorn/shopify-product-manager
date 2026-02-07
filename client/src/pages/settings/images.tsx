import { Image } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle } from '@carbon/react';

export default function ImagesSettings() {
  return (
    <SettingsPageLayout
      section="images"
      title="Images (Alt Text)"
      description="Configure image alt text generation"
      icon={<Image className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <Toggle
            id="enableAltGenerator"
            labelText="Enable Alt Generator"
            labelA="Off"
            labelB="On"
            toggled={data?.enableAltGenerator ?? true}
            onToggle={(checked: boolean) => setData({ ...data, enableAltGenerator: checked })}
            data-testid="switch-enable-alt"
          />
          <p className="text-sm text-secondary">Auto-generate alt text for images</p>

          <div>
            <TextInput
              id="altTemplate"
              labelText="Alt Text Template"
              value={data?.altTemplate || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, altTemplate: e.target.value })}
              placeholder="{{title}} - {{variant}}"
              data-testid="input-alt-template"
            />
            <p className="text-sm text-secondary mt-1">Available variables: {"{{title}}"}, {"{{variant}}"}, {"{{brand}}"}</p>
          </div>

          <div>
            <TextInput
              id="maxAltLength"
              labelText="Max Alt Length"
              type="number"
              value={String(data?.maxAltLength || 125)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxAltLength: parseInt(e.target.value) || 125 })}
              data-testid="input-max-alt-length"
            />
            <p className="text-sm text-secondary mt-1">Recommended: 100-125 characters</p>
          </div>

          <Toggle
            id="avoidStuffing"
            labelText="Avoid Keyword Stuffing"
            labelA="Off"
            labelB="On"
            toggled={data?.avoidStuffing ?? true}
            onToggle={(checked: boolean) => setData({ ...data, avoidStuffing: checked })}
            data-testid="switch-avoid-stuffing"
          />
          <p className="text-sm text-secondary">Prevent over-optimized alt text</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
