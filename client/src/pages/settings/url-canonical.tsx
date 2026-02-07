import { Link2 } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle, Dropdown } from '@carbon/react';

export default function UrlCanonicalSettings() {
  return (
    <SettingsPageLayout
      section="urlCanonical"
      title="URL & Canonical"
      description="Configure URL structure and canonical tag settings"
      icon={<Link2 className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              id="maxUrlLength"
              labelText="Max URL Length"
              type="number"
              value={String(data?.maxUrlLength || 100)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxUrlLength: parseInt(e.target.value) || 100 })}
              data-testid="input-max-url-length"
            />
            <Dropdown
              id="separator"
              label="Select"
              titleText="URL Separator"
              items={[
                { id: "-", label: "Hyphen (-)" },
                { id: "_", label: "Underscore (_)" },
              ]}
              itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
              selectedItem={
                [{ id: "-", label: "Hyphen (-)" }, { id: "_", label: "Underscore (_)" }]
                  .find(i => i.id === (data?.separator || "-")) || { id: "-", label: "Hyphen (-)" }
              }
              onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
                if (selectedItem) setData({ ...data, separator: selectedItem.id });
              }}
              data-testid="select-separator"
            />
          </div>

          <div className="space-y-4">
            <Toggle
              id="lowercase"
              labelText="Force Lowercase"
              labelA="Off"
              labelB="On"
              toggled={data?.lowercase ?? true}
              onToggle={(checked: boolean) => setData({ ...data, lowercase: checked })}
              data-testid="switch-lowercase"
            />
            <p className="text-sm text-secondary">Convert all URLs to lowercase</p>

            <Toggle
              id="removeStopWords"
              labelText="Remove Stop Words"
              labelA="Off"
              labelB="On"
              toggled={data?.removeStopWords ?? true}
              onToggle={(checked: boolean) => setData({ ...data, removeStopWords: checked })}
              data-testid="switch-remove-stop-words"
            />
            <p className="text-sm text-secondary">Remove common words like &quot;the&quot;, &quot;and&quot;, etc.</p>

            <Toggle
              id="auto301OnSlugChange"
              labelText="Auto 301 on Slug Change"
              labelA="Off"
              labelB="On"
              toggled={data?.auto301OnSlugChange ?? true}
              onToggle={(checked: boolean) => setData({ ...data, auto301OnSlugChange: checked })}
              data-testid="switch-auto-301"
            />
            <p className="text-sm text-secondary">Automatically create redirects when URLs change</p>
          </div>

          <Dropdown
            id="canonicalMode"
            label="Select"
              titleText="Canonical Mode"
            items={[
              { id: "self", label: "Self-referencing" },
              { id: "primaryVariant", label: "Primary Variant" },
              { id: "collection", label: "Collection" },
              { id: "customRules", label: "Custom Rules" },
            ]}
            itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
            selectedItem={
              [
                { id: "self", label: "Self-referencing" },
                { id: "primaryVariant", label: "Primary Variant" },
                { id: "collection", label: "Collection" },
                { id: "customRules", label: "Custom Rules" },
              ].find(i => i.id === (data?.canonicalMode || "self")) || { id: "self", label: "Self-referencing" }
            }
            onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
              if (selectedItem) setData({ ...data, canonicalMode: selectedItem.id });
            }}
            data-testid="select-canonical-mode"
          />

          <div>
            <TextInput
              id="stripQueryParams"
              labelText="Strip Query Parameters"
              value={data?.stripQueryParams || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, stripQueryParams: e.target.value })}
              placeholder="utm_source,utm_medium,ref (comma-separated)"
              data-testid="input-strip-query-params"
            />
            <p className="text-sm text-secondary mt-1">Query parameters to remove from canonical URLs</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
