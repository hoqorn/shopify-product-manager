import { Tags as TagsIcon } from "lucide-react";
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
          <div className="space-y-2">
            <Label htmlFor="maxTagsPerProduct">Max Tags per Product</Label>
            <Input
              id="maxTagsPerProduct"
              type="number"
              value={data?.maxTagsPerProduct || 10}
              onChange={(e) => setData({ ...data, maxTagsPerProduct: parseInt(e.target.value) || 10 })}
              data-testid="input-max-tags"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="autoGenerate">Auto-generate Tags</Label>
              <p className="text-sm text-muted-foreground">Automatically generate tags from product content</p>
            </div>
            <Switch
              id="autoGenerate"
              checked={data?.autoGenerate ?? false}
              onCheckedChange={(checked) => setData({ ...data, autoGenerate: checked })}
              data-testid="switch-auto-generate"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bannedWords">Banned Words</Label>
            <Input
              id="bannedWords"
              value={data?.bannedWords || ""}
              onChange={(e) => setData({ ...data, bannedWords: e.target.value })}
              placeholder="word1,word2,word3 (comma-separated)"
              data-testid="input-banned-words"
            />
            <p className="text-sm text-muted-foreground">Words to exclude from auto-generated tags</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="casing">Tag Casing</Label>
            <Select
              value={data?.casing || "lower"}
              onValueChange={(value) => setData({ ...data, casing: value })}
            >
              <SelectTrigger data-testid="select-casing">
                <SelectValue placeholder="Select casing" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="keep">Keep Original</SelectItem>
                <SelectItem value="lower">Lowercase</SelectItem>
                <SelectItem value="title">Title Case</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="dedupe">Remove Duplicates</Label>
              <p className="text-sm text-muted-foreground">Automatically remove duplicate tags</p>
            </div>
            <Switch
              id="dedupe"
              checked={data?.dedupe ?? true}
              onCheckedChange={(checked) => setData({ ...data, dedupe: checked })}
              data-testid="switch-dedupe"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
