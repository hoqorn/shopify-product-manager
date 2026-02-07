import { FileText } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle, Dropdown } from '@carbon/react';

export default function MetaDescriptionSettings() {
  return (
    <SettingsPageLayout
      section="metaDescription"
      title="Meta Description"
      description="Configure meta description templates and rules"
      icon={<FileText className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div>
            <TextInput
              id="maxLength"
              labelText="Max Description Length"
              type="number"
              value={String(data?.maxLength || 160)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxLength: parseInt(e.target.value) || 160 })}
              data-testid="input-max-length"
            />
            <p className="text-sm text-secondary mt-1">Recommended: 150-160 characters</p>
          </div>

          <div className="space-y-4">
            <TextInput
              id="templateProduct"
              labelText="Product Description Template"
              value={data?.templateProduct || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templateProduct: e.target.value })}
              placeholder="{{shortDescription}} Shop now for {{title}}."
              data-testid="input-template-product"
            />

            <TextInput
              id="templateCollection"
              labelText="Collection Description Template"
              value={data?.templateCollection || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templateCollection: e.target.value })}
              placeholder="Browse our {{collection}} collection."
              data-testid="input-template-collection"
            />

            <TextInput
              id="templatePage"
              labelText="Page Description Template"
              value={data?.templatePage || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templatePage: e.target.value })}
              placeholder="{{description}}"
              data-testid="input-template-page"
            />

            <TextInput
              id="templateBlog"
              labelText="Blog Description Template"
              value={data?.templateBlog || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templateBlog: e.target.value })}
              placeholder="{{excerpt}}"
              data-testid="input-template-blog"
            />
          </div>

          <Dropdown
            id="fallbackOrder"
            label="Select"
              titleText="Fallback Order"
            items={[
              { id: "shortDescription", label: "Short Description" },
              { id: "fullDescription", label: "Full Description" },
              { id: "productTitle", label: "Product Title" },
            ]}
            itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
            selectedItem={
              [
                { id: "shortDescription", label: "Short Description" },
                { id: "fullDescription", label: "Full Description" },
                { id: "productTitle", label: "Product Title" },
              ].find(i => i.id === (data?.fallbackOrder || "shortDescription")) || { id: "shortDescription", label: "Short Description" }
            }
            onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
              if (selectedItem) setData({ ...data, fallbackOrder: selectedItem.id });
            }}
            data-testid="select-fallback-order"
          />

          <Toggle
            id="preventRepetition"
            labelText="Prevent Repetition"
            labelA="Off"
            labelB="On"
            toggled={data?.preventRepetition ?? true}
            onToggle={(checked: boolean) => setData({ ...data, preventRepetition: checked })}
            data-testid="switch-prevent-repetition"
          />
          <p className="text-sm text-secondary">Avoid repeating words from the title</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
