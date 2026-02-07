import { FileText } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle } from '@carbon/react';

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
            <TextInput
              id="minWords"
              labelText="Minimum Words"
              type="number"
              value={String(data?.minWords || 100)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, minWords: parseInt(e.target.value) || 100 })}
              data-testid="input-min-words"
            />
            <TextInput
              id="maxWords"
              labelText="Maximum Words"
              type="number"
              value={String(data?.maxWords || 1000)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxWords: parseInt(e.target.value) || 1000 })}
              data-testid="input-max-words"
            />
          </div>

          <div className="space-y-4">
            <Toggle
              id="allowHeadings"
              labelText="Allow Headings"
              labelA="Off"
              labelB="On"
              toggled={data?.allowHeadings ?? true}
              onToggle={(checked: boolean) => setData({ ...data, allowHeadings: checked })}
              data-testid="switch-allow-headings"
            />
            <p className="text-sm text-secondary">Allow H2, H3 headings in descriptions</p>

            <Toggle
              id="addFaqBlock"
              labelText="Add FAQ Block"
              labelA="Off"
              labelB="On"
              toggled={data?.addFaqBlock ?? false}
              onToggle={(checked: boolean) => setData({ ...data, addFaqBlock: checked })}
              data-testid="switch-add-faq"
            />
            <p className="text-sm text-secondary">Auto-generate FAQ section for products</p>

            <Toggle
              id="keywordGuard"
              labelText="Keyword Guard"
              labelA="Off"
              labelB="On"
              toggled={data?.keywordGuard ?? true}
              onToggle={(checked: boolean) => setData({ ...data, keywordGuard: checked })}
              data-testid="switch-keyword-guard"
            />
            <p className="text-sm text-secondary">Prevent keyword stuffing in descriptions</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
