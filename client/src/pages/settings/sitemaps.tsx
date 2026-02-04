import { Map } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="includeTags">Include Tag Pages</Label>
                <p className="text-sm text-muted-foreground">Add tag pages to sitemap</p>
              </div>
              <Switch
                id="includeTags"
                checked={data?.includeTags ?? false}
                onCheckedChange={(checked) => setData({ ...data, includeTags: checked })}
                data-testid="switch-include-tags"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="includeFilters">Include Filter Pages</Label>
                <p className="text-sm text-muted-foreground">Add filtered URLs to sitemap</p>
              </div>
              <Switch
                id="includeFilters"
                checked={data?.includeFilters ?? false}
                onCheckedChange={(checked) => setData({ ...data, includeFilters: checked })}
                data-testid="switch-include-filters"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="lastmodStrategy">Lastmod Strategy</Label>
            <Select
              value={data?.lastmodStrategy || "updatedAt"}
              onValueChange={(value) => setData({ ...data, lastmodStrategy: value })}
            >
              <SelectTrigger data-testid="select-lastmod">
                <SelectValue placeholder="Select strategy" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="updatedAt">Use Updated At</SelectItem>
                <SelectItem value="none">No Lastmod</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">How to set the lastmod date for sitemap entries</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
