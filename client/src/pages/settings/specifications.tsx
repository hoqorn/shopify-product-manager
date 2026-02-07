import { List } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle, Dropdown } from '@carbon/react';

export default function SpecificationsSettings() {
  return (
    <SettingsPageLayout
      section="specifications"
      title="Specifications"
      description="Configure product specifications format"
      icon={<List className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <Dropdown
            id="format"
            label="Select"
              titleText="Display Format"
            items={[
              { id: "table", label: "Table" },
              { id: "list", label: "List" },
            ]}
            itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
            selectedItem={
              [
                { id: "table", label: "Table" },
                { id: "list", label: "List" },
              ].find(i => i.id === (data?.format || "table")) || { id: "table", label: "Table" }
            }
            onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
              if (selectedItem) setData({ ...data, format: selectedItem.id });
            }}
            data-testid="select-format"
          />

          <TextInput
            id="maxAttributes"
            labelText="Max Attributes"
            type="number"
            value={String(data?.maxAttributes || 20)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxAttributes: parseInt(e.target.value) || 20 })}
            data-testid="input-max-attributes"
          />

          <div className="space-y-4">
            <Toggle
              id="normalizeAttributeNames"
              labelText="Normalize Attribute Names"
              labelA="Off"
              labelB="On"
              toggled={data?.normalizeAttributeNames ?? true}
              onToggle={(checked: boolean) => setData({ ...data, normalizeAttributeNames: checked })}
              data-testid="switch-normalize"
            />
            <p className="text-sm text-secondary">Standardize attribute name formatting</p>

            <Toggle
              id="enableJsonLdSpecs"
              labelText="Enable JSON-LD Specs"
              labelA="Off"
              labelB="On"
              toggled={data?.enableJsonLdSpecs ?? true}
              onToggle={(checked: boolean) => setData({ ...data, enableJsonLdSpecs: checked })}
              data-testid="switch-jsonld-specs"
            />
            <p className="text-sm text-secondary">Include specifications in structured data</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
