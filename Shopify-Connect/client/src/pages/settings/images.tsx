import { Image } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export default function ImagesSettings() {
  return (
    <SettingsPageLayout
      section="images"
      title="Images (Alt Text)"
      description="Configure image alt text generation"
      icon={<Image className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableAltGenerator">Enable Alt Generator</Label>
              <p className="text-sm text-muted-foreground">Auto-generate alt text for images</p>
            </div>
            <Switch
              id="enableAltGenerator"
              checked={data?.enableAltGenerator ?? true}
              onCheckedChange={(checked) => setData({ ...data, enableAltGenerator: checked })}
              data-testid="switch-enable-alt"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="altTemplate">Alt Text Template</Label>
            <Input
              id="altTemplate"
              value={data?.altTemplate || ""}
              onChange={(e) => setData({ ...data, altTemplate: e.target.value })}
              placeholder="{{title}} - {{variant}}"
              data-testid="input-alt-template"
            />
            <p className="text-sm text-muted-foreground">Available variables: {"{{title}}"}, {"{{variant}}"}, {"{{brand}}"}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxAltLength">Max Alt Length</Label>
            <Input
              id="maxAltLength"
              type="number"
              value={data?.maxAltLength || 125}
              onChange={(e) => setData({ ...data, maxAltLength: parseInt(e.target.value) || 125 })}
              data-testid="input-max-alt-length"
            />
            <p className="text-sm text-muted-foreground">Recommended: 100-125 characters</p>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="avoidStuffing">Avoid Keyword Stuffing</Label>
              <p className="text-sm text-muted-foreground">Prevent over-optimized alt text</p>
            </div>
            <Switch
              id="avoidStuffing"
              checked={data?.avoidStuffing ?? true}
              onCheckedChange={(checked) => setData({ ...data, avoidStuffing: checked })}
              data-testid="switch-avoid-stuffing"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
