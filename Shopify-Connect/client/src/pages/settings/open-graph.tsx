import { Share2 } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export default function OpenGraphSettings() {
  return (
    <SettingsPageLayout
      section="openGraph"
      title="Open Graph"
      description="Configure social sharing settings"
      icon={<Share2 className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableOgTags">Enable Open Graph Tags</Label>
              <p className="text-sm text-muted-foreground">Add OG meta tags for social sharing</p>
            </div>
            <Switch
              id="enableOgTags"
              checked={data?.enableOgTags ?? true}
              onCheckedChange={(checked) => setData({ ...data, enableOgTags: checked })}
              data-testid="switch-enable-og"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ogTitleTemplate">OG Title Template</Label>
            <Input
              id="ogTitleTemplate"
              value={data?.ogTitleTemplate || ""}
              onChange={(e) => setData({ ...data, ogTitleTemplate: e.target.value })}
              placeholder="{{title}}"
              data-testid="input-og-title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ogDescTemplate">OG Description Template</Label>
            <Input
              id="ogDescTemplate"
              value={data?.ogDescTemplate || ""}
              onChange={(e) => setData({ ...data, ogDescTemplate: e.target.value })}
              placeholder="{{shortDescription}}"
              data-testid="input-og-desc"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="twitterCards">Enable Twitter Cards</Label>
              <p className="text-sm text-muted-foreground">Add Twitter card meta tags</p>
            </div>
            <Switch
              id="twitterCards"
              checked={data?.twitterCards ?? true}
              onCheckedChange={(checked) => setData({ ...data, twitterCards: checked })}
              data-testid="switch-twitter-cards"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
