import { Map } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle, Dropdown } from '@carbon/react';

export default function SitemapsSettings() {
  return (
    <SettingsPageLayout
      section="sitemaps"
      title="Sitemaps"
      description="Configure sitemap generation"
      icon={<Map className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="space-y-4">
            <Toggle
              id="includeTags"
              labelText="Include Tag Pages"
              labelA="Off"
              labelB="On"
              toggled={data?.includeTags ?? false}
              onToggle={(checked: boolean) => setData({ ...data, includeTags: checked })}
              data-testid="switch-include-tags"
            />
            <p className="text-sm text-secondary">Add tag pages to sitemap</p>

            <Toggle
              id="includeFilters"
              labelText="Include Filter Pages"
              labelA="Off"
              labelB="On"
              toggled={data?.includeFilters ?? false}
              onToggle={(checked: boolean) => setData({ ...data, includeFilters: checked })}
              data-testid="switch-include-filters"
            />
            <p className="text-sm text-secondary">Add filtered URLs to sitemap</p>
          </div>

          <div>
            <Dropdown
              id="lastmodStrategy"
              label="Select"
              titleText="Lastmod Strategy"
              items={[
                { id: "updatedAt", label: "Use Updated At" },
                { id: "none", label: "No Lastmod" },
              ]}
              itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
              selectedItem={
                [
                  { id: "updatedAt", label: "Use Updated At" },
                  { id: "none", label: "No Lastmod" },
                ].find(i => i.id === (data?.lastmodStrategy || "updatedAt")) || { id: "updatedAt", label: "Use Updated At" }
              }
              onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
                if (selectedItem) setData({ ...data, lastmodStrategy: selectedItem.id });
              }}
              data-testid="select-lastmod"
            />
            <p className="text-sm text-secondary mt-1">How to set the lastmod date for sitemap entries</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
