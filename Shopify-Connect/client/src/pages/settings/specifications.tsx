import { List } from "lucide-react";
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

export default function SpecificationsSettings() {
  return (
    <SettingsPageLayout
      section="specifications"
      title="Specifications"
      description="Configure product specifications format"
      icon={<List className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="format">Display Format</Label>
            <Select
              value={data?.format || "table"}
              onValueChange={(value) => setData({ ...data, format: value })}
            >
              <SelectTrigger data-testid="select-format">
                <SelectValue placeholder="Select format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="table">Table</SelectItem>
                <SelectItem value="list">List</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxAttributes">Max Attributes</Label>
            <Input
              id="maxAttributes"
              type="number"
              value={data?.maxAttributes || 20}
              onChange={(e) => setData({ ...data, maxAttributes: parseInt(e.target.value) || 20 })}
              data-testid="input-max-attributes"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="normalizeAttributeNames">Normalize Attribute Names</Label>
                <p className="text-sm text-muted-foreground">Standardize attribute name formatting</p>
              </div>
              <Switch
                id="normalizeAttributeNames"
                checked={data?.normalizeAttributeNames ?? true}
                onCheckedChange={(checked) => setData({ ...data, normalizeAttributeNames: checked })}
                data-testid="switch-normalize"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="enableJsonLdSpecs">Enable JSON-LD Specs</Label>
                <p className="text-sm text-muted-foreground">Include specifications in structured data</p>
              </div>
              <Switch
                id="enableJsonLdSpecs"
                checked={data?.enableJsonLdSpecs ?? true}
                onCheckedChange={(checked) => setData({ ...data, enableJsonLdSpecs: checked })}
                data-testid="switch-jsonld-specs"
              />
            </div>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
