import { FileText } from "lucide-react";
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

export default function MetaDescriptionSettings() {
  return (
    <SettingsPageLayout
      section="metaDescription"
      title="Meta Description"
      description="Configure meta description templates and rules"
      icon={<FileText className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="maxLength">Max Description Length</Label>
            <Input
              id="maxLength"
              type="number"
              value={data?.maxLength || 160}
              onChange={(e) => setData({ ...data, maxLength: parseInt(e.target.value) || 160 })}
              data-testid="input-max-length"
            />
            <p className="text-sm text-muted-foreground">Recommended: 150-160 characters</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="templateProduct">Product Description Template</Label>
              <Input
                id="templateProduct"
                value={data?.templateProduct || ""}
                onChange={(e) => setData({ ...data, templateProduct: e.target.value })}
                placeholder="{{shortDescription}} Shop now for {{title}}."
                data-testid="input-template-product"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="templateCollection">Collection Description Template</Label>
              <Input
                id="templateCollection"
                value={data?.templateCollection || ""}
                onChange={(e) => setData({ ...data, templateCollection: e.target.value })}
                placeholder="Browse our {{collection}} collection."
                data-testid="input-template-collection"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="templatePage">Page Description Template</Label>
              <Input
                id="templatePage"
                value={data?.templatePage || ""}
                onChange={(e) => setData({ ...data, templatePage: e.target.value })}
                placeholder="{{description}}"
                data-testid="input-template-page"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="templateBlog">Blog Description Template</Label>
              <Input
                id="templateBlog"
                value={data?.templateBlog || ""}
                onChange={(e) => setData({ ...data, templateBlog: e.target.value })}
                placeholder="{{excerpt}}"
                data-testid="input-template-blog"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fallbackOrder">Fallback Order</Label>
            <Select
              value={data?.fallbackOrder || "shortDescription"}
              onValueChange={(value) => setData({ ...data, fallbackOrder: value })}
            >
              <SelectTrigger data-testid="select-fallback-order">
                <SelectValue placeholder="Select fallback" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="shortDescription">Short Description</SelectItem>
                <SelectItem value="fullDescription">Full Description</SelectItem>
                <SelectItem value="productTitle">Product Title</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="preventRepetition">Prevent Repetition</Label>
              <p className="text-sm text-muted-foreground">Avoid repeating words from the title</p>
            </div>
            <Switch
              id="preventRepetition"
              checked={data?.preventRepetition ?? true}
              onCheckedChange={(checked) => setData({ ...data, preventRepetition: checked })}
              data-testid="switch-prevent-repetition"
            />
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
