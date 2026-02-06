import { EyeOff } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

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
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="noindexSearchPages">Noindex Search Pages</Label>
                <p className="text-sm text-muted-foreground">Prevent search result pages from indexing</p>
              </div>
              <Switch
                id="noindexSearchPages"
                checked={data?.noindexSearchPages ?? true}
                onCheckedChange={(checked) => setData({ ...data, noindexSearchPages: checked })}
                data-testid="switch-noindex-search"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="noindexTagPages">Noindex Tag Pages</Label>
                <p className="text-sm text-muted-foreground">Prevent tag pages from indexing</p>
              </div>
              <Switch
                id="noindexTagPages"
                checked={data?.noindexTagPages ?? false}
                onCheckedChange={(checked) => setData({ ...data, noindexTagPages: checked })}
                data-testid="switch-noindex-tag"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="noindexFilteredUrls">Noindex Filtered URLs</Label>
                <p className="text-sm text-muted-foreground">Prevent filter/sort pages from indexing</p>
              </div>
              <Switch
                id="noindexFilteredUrls"
                checked={data?.noindexFilteredUrls ?? true}
                onCheckedChange={(checked) => setData({ ...data, noindexFilteredUrls: checked })}
                data-testid="switch-noindex-filtered"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="noindexPaginated">Noindex Paginated Pages</Label>
                <p className="text-sm text-muted-foreground">Prevent page 2+ from indexing</p>
              </div>
              <Switch
                id="noindexPaginated"
                checked={data?.noindexPaginated ?? false}
                onCheckedChange={(checked) => setData({ ...data, noindexPaginated: checked })}
                data-testid="switch-noindex-paginated"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="customNoindexRules">Custom Noindex Rules</Label>
            <Textarea
              id="customNoindexRules"
              value={data?.customNoindexRules || ""}
              onChange={(e) => setData({ ...data, customNoindexRules: e.target.value })}
              placeholder="/preview/*&#10;/account/*&#10;/checkout/*"
              className="min-h-[120px] font-mono text-sm"
              data-testid="textarea-custom-noindex"
            />
            <p className="text-sm text-muted-foreground">One URL pattern per line (supports wildcards)</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
