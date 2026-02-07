import { AlignLeft } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { TextInput, Dropdown } from '@carbon/react';

export default function ShortDescriptionSettings() {
  return (
    <SettingsPageLayout
      section="shortDescription"
      title="Short Description"
      description="Configure short description format and rules"
      icon={<AlignLeft className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <TextInput
            id="maxChars"
            labelText="Max Characters"
            type="number"
            value={String(data?.maxChars || 300)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, maxChars: parseInt(e.target.value) || 300 })}
            data-testid="input-max-chars"
          />

          <Dropdown
            id="format"
            label="Select"
              titleText="Format"
            items={[
              { id: "paragraph", label: "Paragraph" },
              { id: "bullets", label: "Bullet Points" },
            ]}
            itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
            selectedItem={
              [
                { id: "paragraph", label: "Paragraph" },
                { id: "bullets", label: "Bullet Points" },
              ].find(i => i.id === (data?.format || "paragraph")) || { id: "paragraph", label: "Paragraph" }
            }
            onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
              if (selectedItem) setData({ ...data, format: selectedItem.id });
            }}
            data-testid="select-format"
          />

          <div>
            <TextInput
              id="bulletCount"
              labelText="Bullet Count"
              type="number"
              value={String(data?.bulletCount || 5)}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, bulletCount: parseInt(e.target.value) || 5 })}
              data-testid="input-bullet-count"
            />
            <p className="text-sm text-secondary mt-1">Number of bullets when using bullet format</p>
          </div>

          <Dropdown
            id="tone"
            label="Select"
              titleText="Tone"
            items={[
              { id: "neutral", label: "Neutral" },
              { id: "sales", label: "Sales-focused" },
              { id: "technical", label: "Technical" },
            ]}
            itemToString={(item: { id: string; label: string }) => item ? item.label : ''}
            selectedItem={
              [
                { id: "neutral", label: "Neutral" },
                { id: "sales", label: "Sales-focused" },
                { id: "technical", label: "Technical" },
              ].find(i => i.id === (data?.tone || "neutral")) || { id: "neutral", label: "Neutral" }
            }
            onChange={({ selectedItem }: { selectedItem: { id: string; label: string } }) => {
              if (selectedItem) setData({ ...data, tone: selectedItem.id });
            }}
            data-testid="select-tone"
          />
        </div>
      )}
    </SettingsPageLayout>
  );
}
