import { ClipboardCheck } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function AuditsSettings() {
  return (
    <SettingsPageLayout
      section="audits"
      title="Audits"
      description="Configure SEO audit flags"
      icon={<ClipboardCheck className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="enableAudits">Enable Audits</Label>
              <p className="text-sm text-muted-foreground">Run SEO audits on products</p>
            </div>
            <Switch
              id="enableAudits"
              checked={data?.enableAudits ?? true}
              onCheckedChange={(checked) => setData({ ...data, enableAudits: checked })}
              data-testid="switch-enable-audits"
            />
          </div>

          <h3 className="font-medium pt-4">Audit Flags</h3>
          <div className="space-y-4 pl-4 border-l-2 border-muted">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="flagMissingMeta">Flag Missing Meta</Label>
                <p className="text-sm text-muted-foreground">Detect missing titles/descriptions</p>
              </div>
              <Switch
                id="flagMissingMeta"
                checked={data?.flagMissingMeta ?? true}
                onCheckedChange={(checked) => setData({ ...data, flagMissingMeta: checked })}
                data-testid="switch-flag-missing-meta"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="flagDuplicateTitles">Flag Duplicate Titles</Label>
                <p className="text-sm text-muted-foreground">Detect duplicate page titles</p>
              </div>
              <Switch
                id="flagDuplicateTitles"
                checked={data?.flagDuplicateTitles ?? true}
                onCheckedChange={(checked) => setData({ ...data, flagDuplicateTitles: checked })}
                data-testid="switch-flag-duplicate"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="flagThinContent">Flag Thin Content</Label>
                <p className="text-sm text-muted-foreground">Detect pages with little content</p>
              </div>
              <Switch
                id="flagThinContent"
                checked={data?.flagThinContent ?? true}
                onCheckedChange={(checked) => setData({ ...data, flagThinContent: checked })}
                data-testid="switch-flag-thin"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="flagAltMissing">Flag Missing Alt Text</Label>
                <p className="text-sm text-muted-foreground">Detect images without alt text</p>
              </div>
              <Switch
                id="flagAltMissing"
                checked={data?.flagAltMissing ?? true}
                onCheckedChange={(checked) => setData({ ...data, flagAltMissing: checked })}
                data-testid="switch-flag-alt"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="flagBrokenLinks">Flag Broken Links</Label>
                <p className="text-sm text-muted-foreground">Detect broken internal links</p>
              </div>
              <Switch
                id="flagBrokenLinks"
                checked={data?.flagBrokenLinks ?? true}
                onCheckedChange={(checked) => setData({ ...data, flagBrokenLinks: checked })}
                data-testid="switch-flag-broken"
              />
            </div>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
