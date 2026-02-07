import { Tags as TagsIcon } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Toggle, Dropdown } from '@carbon/react';

export default function TagsSettings() {
  return (
    <SettingsPageLayout
      section="tags"
      title="Tags"
      description="Configure product tag rules"
      icon={<TagsIcon className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <TextInput
            id="maxTagsPerProduct"
            labelText="Max Tags per Product"
            type="number"
            value={String(data?.maxTagsPerProduct || 10)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxTagsPerProduct: parseInt(e.target.value) || 10 })}
            data-testid="input-max-tags"
          />

          <Toggle
            id="autoGenerate"
            labelText="Auto-generate Tags"
            labelA="Off"
            labelB="On"
            toggled={data?.autoGenerate ?? false}
            onToggle={(checked: boolean) => setData({ ...data, autoGenerate: checked })}
            data-testid="switch-auto-generate"
          />
          <p className="text-sm text-secondary">Automatically generate tags from product content</p>

          <div>
            <TextInput
              id="bannedWords"
              labelText="Banned Words"
              value={data?.bannedWords || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, bannedWords: e.target.value })}
              placeholder="word1,word2,word3 (comma-separated)"
              data-testid="input-banned-words"
            />
            <p className="text-sm text-secondary mt-1">Words to exclude from auto-generated tags</p>
          </div>

          <Dropdown
            id="casing"
            label="Select"
              titleText="Tag Casing"
            items={[
              { id: "keep", label: "Keep Original" },
              { id: "lower", label: "Lowercase" },
              { id: "title", label: "Title Case" },
            ]}
            itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
            selectedItem={
              [
                { id: "keep", label: "Keep Original" },
                { id: "lower", label: "Lowercase" },
                { id: "title", label: "Title Case" },
              ].find(i => i.id === (data?.casing || "lower")) || { id: "lower", label: "Lowercase" }
            }
            onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
              if (selectedItem) setData({ ...data, casing: selectedItem.id });
            }}
            data-testid="select-casing"
          />

          <Toggle
            id="dedupe"
            labelText="Remove Duplicates"
            labelA="Off"
            labelB="On"
            toggled={data?.dedupe ?? true}
            onToggle={(checked: boolean) => setData({ ...data, dedupe: checked })}
            data-testid="switch-dedupe"
          />
          <p className="text-sm text-secondary">Automatically remove duplicate tags</p>
        </div>
      )}
    </SettingsPageLayout>
  );
}
