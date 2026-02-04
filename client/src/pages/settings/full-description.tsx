import { FileText } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export default function FullDescriptionSettings() {
  return (
    <SettingsPageLayout
      section="fullDescription"
      title="Full Description"
      description="Configure full description rules and requirements"
      icon={<FileText className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="minWords">Minimum Words</Label>
              <Input
                id="minWords"
                type="number"
                value={data?.minWords || 100}
                onChange={(e) => setData({ ...data, minWords: parseInt(e.target.value) || 100 })}
                data-testid="input-min-words"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxWords">Maximum Words</Label>
              <Input
                id="maxWords"
                type="number"
                value={data?.maxWords || 1000}
                onChange={(e) => setData({ ...data, maxWords: parseInt(e.target.value) || 1000 })}
                data-testid="input-max-words"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="allowHeadings">Allow Headings</Label>
                <p className="text-sm text-muted-foreground">Allow H2, H3 headings in descriptions</p>
              </div>
              <Switch
                id="allowHeadings"
                checked={data?.allowHeadings ?? true}
                onCheckedChange={(checked) => setData({ ...data, allowHeadings: checked })}
                data-testid="switch-allow-headings"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="addFaqBlock">Add FAQ Block</Label>
                <p className="text-sm text-muted-foreground">Auto-generate FAQ section for products</p>
              </div>
              <Switch
                id="addFaqBlock"
                checked={data?.addFaqBlock ?? false}
                onCheckedChange={(checked) => setData({ ...data, addFaqBlock: checked })}
                data-testid="switch-add-faq"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="keywordGuard">Keyword Guard</Label>
                <p className="text-sm text-muted-foreground">Prevent keyword stuffing in descriptions</p>
              </div>
              <Switch
                id="keywordGuard"
                checked={data?.keywordGuard ?? true}
                onCheckedChange={(checked) => setData({ ...data, keywordGuard: checked })}
                data-testid="switch-keyword-guard"
              />
            </div>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
