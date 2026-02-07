import { EyeOff } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle, TextArea } from '@carbon/react';

export default function IndexingSettings() {
  return (
    <SettingsPageLayout
      section="indexing"
      title="Indexing"
      description="Configure robots and indexing rules"
      icon={<EyeOff className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="space-y-4">
            <Toggle
              id="noindexSearchPages"
              labelText="Noindex Search Pages"
              labelA="Off"
              labelB="On"
              toggled={data?.noindexSearchPages ?? true}
              onToggle={(checked: boolean) => setData({ ...data, noindexSearchPages: checked })}
              data-testid="switch-noindex-search"
            />
            <p className="text-sm text-secondary">Prevent search result pages from indexing</p>

            <Toggle
              id="noindexTagPages"
              labelText="Noindex Tag Pages"
              labelA="Off"
              labelB="On"
              toggled={data?.noindexTagPages ?? false}
              onToggle={(checked: boolean) => setData({ ...data, noindexTagPages: checked })}
              data-testid="switch-noindex-tag"
            />
            <p className="text-sm text-secondary">Prevent tag pages from indexing</p>

            <Toggle
              id="noindexFilteredUrls"
              labelText="Noindex Filtered URLs"
              labelA="Off"
              labelB="On"
              toggled={data?.noindexFilteredUrls ?? true}
              onToggle={(checked: boolean) => setData({ ...data, noindexFilteredUrls: checked })}
              data-testid="switch-noindex-filtered"
            />
            <p className="text-sm text-secondary">Prevent filter/sort pages from indexing</p>

            <Toggle
              id="noindexPaginated"
              labelText="Noindex Paginated Pages"
              labelA="Off"
              labelB="On"
              toggled={data?.noindexPaginated ?? false}
              onToggle={(checked: boolean) => setData({ ...data, noindexPaginated: checked })}
              data-testid="switch-noindex-paginated"
            />
            <p className="text-sm text-secondary">Prevent page 2+ from indexing</p>
          </div>

          <div>
            <TextArea
              id="customNoindexRules"
              labelText="Custom Noindex Rules"
              value={data?.customNoindexRules || ""}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setData({ ...data, customNoindexRules: e.target.value })}
              placeholder={"/preview/*\n/account/*\n/checkout/*"}
              rows={6}
              data-testid="textarea-custom-noindex"
            />
            <p className="text-sm text-secondary mt-1">One URL pattern per line (supports wildcards)</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
