import { Link2 } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function UrlCanonicalSettings() {
  return (
    <SettingsPageLayout
      section="urlCanonical"
      title="URL & Canonical"
      description="Configure URL structure and canonical tag settings"
      icon={<Link2 className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="maxUrlLength">Max URL Length</Label>
              <Input
                id="maxUrlLength"
                type="number"
                value={data?.maxUrlLength || 100}
                onChange={(e) => setData({ ...data, maxUrlLength: parseInt(e.target.value) || 100 })}
                data-testid="input-max-url-length"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="separator">URL Separator</Label>
              <Select
                value={data?.separator || "-"}
                onValueChange={(value) => setData({ ...data, separator: value })}
              >
                <SelectTrigger data-testid="select-separator">
                  <SelectValue placeholder="Select separator" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="-">Hyphen (-)</SelectItem>
                  <SelectItem value="_">Underscore (_)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="lowercase">Force Lowercase</Label>
                <p className="text-sm text-muted-foreground">Convert all URLs to lowercase</p>
              </div>
              <Switch
                id="lowercase"
                checked={data?.lowercase ?? true}
                onCheckedChange={(checked) => setData({ ...data, lowercase: checked })}
                data-testid="switch-lowercase"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="removeStopWords">Remove Stop Words</Label>
                <p className="text-sm text-muted-foreground">Remove common words like &quot;the&quot;, &quot;and&quot;, etc.</p>
              </div>
              <Switch
                id="removeStopWords"
                checked={data?.removeStopWords ?? true}
                onCheckedChange={(checked) => setData({ ...data, removeStopWords: checked })}
                data-testid="switch-remove-stop-words"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="auto301OnSlugChange">Auto 301 on Slug Change</Label>
                <p className="text-sm text-muted-foreground">Automatically create redirects when URLs change</p>
              </div>
              <Switch
                id="auto301OnSlugChange"
                checked={data?.auto301OnSlugChange ?? true}
                onCheckedChange={(checked) => setData({ ...data, auto301OnSlugChange: checked })}
                data-testid="switch-auto-301"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="canonicalMode">Canonical Mode</Label>
            <Select
              value={data?.canonicalMode || "self"}
              onValueChange={(value) => setData({ ...data, canonicalMode: value })}
            >
              <SelectTrigger data-testid="select-canonical-mode">
                <SelectValue placeholder="Select canonical mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="self">Self-referencing</SelectItem>
                <SelectItem value="primaryVariant">Primary Variant</SelectItem>
                <SelectItem value="collection">Collection</SelectItem>
                <SelectItem value="customRules">Custom Rules</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="stripQueryParams">Strip Query Parameters</Label>
            <Input
              id="stripQueryParams"
              value={data?.stripQueryParams || ""}
              onChange={(e) => setData({ ...data, stripQueryParams: e.target.value })}
              placeholder="utm_source,utm_medium,ref (comma-separated)"
              data-testid="input-strip-query-params"
            />
            <p className="text-sm text-muted-foreground">Query parameters to remove from canonical URLs</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
