import { Type } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle, Dropdown } from '@carbon/react';

export default function MetaTitleSettings() {
  return (
    <SettingsPageLayout
      section="metaTitle"
      title="Meta Title"
      description="Configure title tag templates and rules"
      icon={<Type className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div>
            <TextInput
              id="maxLength"
              labelText="Max Title Length"
              type="number"
              value={String(data?.maxLength || 60)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxLength: parseInt(e.target.value) || 60 })}
              data-testid="input-max-length"
            />
            <p className="text-sm text-secondary mt-1">Recommended: 50-60 characters</p>
          </div>

          <div className="space-y-4">
            <TextInput
              id="templateProduct"
              labelText="Product Title Template"
              value={data?.templateProduct || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templateProduct: e.target.value })}
              placeholder="{{title}} | {{brand}}"
              data-testid="input-template-product"
            />

            <TextInput
              id="templateCollection"
              labelText="Collection Title Template"
              value={data?.templateCollection || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templateCollection: e.target.value })}
              placeholder="{{collection}} | {{brand}}"
              data-testid="input-template-collection"
            />

            <TextInput
              id="templatePage"
              labelText="Page Title Template"
              value={data?.templatePage || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templatePage: e.target.value })}
              placeholder="{{title}} | {{brand}}"
              data-testid="input-template-page"
            />

            <TextInput
              id="templateBlog"
              labelText="Blog Title Template"
              value={data?.templateBlog || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, templateBlog: e.target.value })}
              placeholder="{{title}} | {{brand}} Blog"
              data-testid="input-template-blog"
            />
          </div>

          <Toggle
            id="brandSuffix"
            labelText="Add Brand Suffix"
            labelA="Off"
            labelB="On"
            toggled={data?.brandSuffix ?? true}
            onToggle={(checked: boolean) => setData({ ...data, brandSuffix: checked })}
            data-testid="switch-brand-suffix"
          />
          <p className="text-sm text-secondary">Append brand name to all titles</p>

          <div>
            <Dropdown
              id="fallbackOrder"
              label="Select"
              titleText="Fallback Order"
              items={[
                { id: "productTitle", label: "Product Title" },
                { id: "shortDescription", label: "Short Description" },
                { id: "fullDescription", label: "Full Description" },
              ]}
              itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
              selectedItem={
                [
                  { id: "productTitle", label: "Product Title" },
                  { id: "shortDescription", label: "Short Description" },
                  { id: "fullDescription", label: "Full Description" },
                ].find(i => i.id === (data?.fallbackOrder || "productTitle")) || { id: "productTitle", label: "Product Title" }
              }
              onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
                if (selectedItem) setData({ ...data, fallbackOrder: selectedItem.id });
              }}
              data-testid="select-fallback-order"
            />
            <p className="text-sm text-secondary mt-1">Fallback source when template variables are missing</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
