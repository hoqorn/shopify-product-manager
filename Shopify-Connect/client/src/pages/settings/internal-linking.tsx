import { LinkIcon } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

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
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableAutoLinks">Enable Auto Links</Label>
              <p className="text-sm text-muted-foreground">Automatically link keywords to pages</p>
            </div>
            <Switch
              id="enableAutoLinks"
              checked={data?.enableAutoLinks ?? false}
              onCheckedChange={(checked) => setData({ ...data, enableAutoLinks: checked })}
              data-testid="switch-enable-auto-links"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxLinksPerPage">Max Links per Page</Label>
            <Input
              id="maxLinksPerPage"
              type="number"
              value={data?.maxLinksPerPage || 5}
              onChange={(e) => setData({ ...data, maxLinksPerPage: parseInt(e.target.value) || 5 })}
              data-testid="input-max-links"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="keywordToUrlMap">Keyword to URL Map</Label>
            <Textarea
              id="keywordToUrlMap"
              value={data?.keywordToUrlMap || ""}
              onChange={(e) => setData({ ...data, keywordToUrlMap: e.target.value })}
              placeholder="running shoes|/collections/running&#10;sneakers|/collections/sneakers"
              className="min-h-[120px] font-mono text-sm"
              data-testid="textarea-keyword-map"
            />
            <p className="text-sm text-muted-foreground">One mapping per line: keyword|url</p>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="avoidSelfLinks">Avoid Self Links</Label>
              <p className="text-sm text-muted-foreground">Prevent linking to the current page</p>
            </div>
            <Switch
              id="avoidSelfLinks"
              checked={data?.avoidSelfLinks ?? true}
              onCheckedChange={(checked) => setData({ ...data, avoidSelfLinks: checked })}
              data-testid="switch-avoid-self-links"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
