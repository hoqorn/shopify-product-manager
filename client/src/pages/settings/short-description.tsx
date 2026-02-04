import { AlignLeft } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
          <div className="space-y-2">
            <Label htmlFor="maxChars">Max Characters</Label>
            <Input
              id="maxChars"
              type="number"
              value={data?.maxChars || 300}
              onChange={(e) => setData({ ...data, maxChars: parseInt(e.target.value) || 300 })}
              data-testid="input-max-chars"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="format">Format</Label>
            <Select
              value={data?.format || "paragraph"}
              onValueChange={(value) => setData({ ...data, format: value })}
            >
              <SelectTrigger data-testid="select-format">
                <SelectValue placeholder="Select format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="paragraph">Paragraph</SelectItem>
                <SelectItem value="bullets">Bullet Points</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bulletCount">Bullet Count</Label>
            <Input
              id="bulletCount"
              type="number"
              value={data?.bulletCount || 5}
              onChange={(e) => setData({ ...data, bulletCount: parseInt(e.target.value) || 5 })}
              data-testid="input-bullet-count"
            />
            <p className="text-sm text-muted-foreground">Number of bullets when using bullet format</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tone">Tone</Label>
            <Select
              value={data?.tone || "neutral"}
              onValueChange={(value) => setData({ ...data, tone: value })}
            >
              <SelectTrigger data-testid="select-tone">
                <SelectValue placeholder="Select tone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="neutral">Neutral</SelectItem>
                <SelectItem value="sales">Sales-focused</SelectItem>
                <SelectItem value="technical">Technical</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
