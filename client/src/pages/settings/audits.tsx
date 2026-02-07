import { ClipboardCheck } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle } from '@carbon/react';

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
          <Toggle
            id="enableAudits"
            labelText="Enable Audits"
            labelA="Off"
            labelB="On"
            toggled={data?.enableAudits ?? true}
            onToggle={(checked: boolean) => setData({ ...data, enableAudits: checked })}
            data-testid="switch-enable-audits"
          />
          <p className="text-sm text-secondary">Run SEO audits on products</p>

          <h3 className="font-medium" style={{ paddingTop: '1rem' }}>Audit Flags</h3>
          <div className="space-y-4 pl-4 border-l-2 border-muted">
            <Toggle
              id="flagMissingMeta"
              labelText="Flag Missing Meta"
              labelA="Off"
              labelB="On"
              toggled={data?.flagMissingMeta ?? true}
              onToggle={(checked: boolean) => setData({ ...data, flagMissingMeta: checked })}
              data-testid="switch-flag-missing-meta"
            />
            <p className="text-sm text-secondary">Detect missing titles/descriptions</p>

            <Toggle
              id="flagDuplicateTitles"
              labelText="Flag Duplicate Titles"
              labelA="Off"
              labelB="On"
              toggled={data?.flagDuplicateTitles ?? true}
              onToggle={(checked: boolean) => setData({ ...data, flagDuplicateTitles: checked })}
              data-testid="switch-flag-duplicate"
            />
            <p className="text-sm text-secondary">Detect duplicate page titles</p>

            <Toggle
              id="flagThinContent"
              labelText="Flag Thin Content"
              labelA="Off"
              labelB="On"
              toggled={data?.flagThinContent ?? true}
              onToggle={(checked: boolean) => setData({ ...data, flagThinContent: checked })}
              data-testid="switch-flag-thin"
            />
            <p className="text-sm text-secondary">Detect pages with little content</p>

            <Toggle
              id="flagAltMissing"
              labelText="Flag Missing Alt Text"
              labelA="Off"
              labelB="On"
              toggled={data?.flagAltMissing ?? true}
              onToggle={(checked: boolean) => setData({ ...data, flagAltMissing: checked })}
              data-testid="switch-flag-alt"
            />
            <p className="text-sm text-secondary">Detect images without alt text</p>

            <Toggle
              id="flagBrokenLinks"
              labelText="Flag Broken Links"
              labelA="Off"
              labelB="On"
              toggled={data?.flagBrokenLinks ?? true}
              onToggle={(checked: boolean) => setData({ ...data, flagBrokenLinks: checked })}
              data-testid="switch-flag-broken"
            />
            <p className="text-sm text-secondary">Detect broken internal links</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
