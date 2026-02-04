import { Type } from "lucide-react";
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

export default function MetaTitleSettings() {
  return (
    <SettingsPageLayout
      section="metaTitle"
      title="Meta Title"
      description="Configure title tag templates and rules"
      icon={<Type className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="maxLength">Max Title Length</Label>
            <Input
              id="maxLength"
              type="number"
              value={data?.maxLength || 60}
              onChange={(e) => setData({ ...data, maxLength: parseInt(e.target.value) || 60 })}
              data-testid="input-max-length"
            />
            <p className="text-sm text-muted-foreground">Recommended: 50-60 characters</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="templateProduct">Product Title Template</Label>
              <Input
                id="templateProduct"
                value={data?.templateProduct || ""}
                onChange={(e) => setData({ ...data, templateProduct: e.target.value })}
                placeholder="{{title}} | {{brand}}"
                data-testid="input-template-product"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="templateCollection">Collection Title Template</Label>
              <Input
                id="templateCollection"
                value={data?.templateCollection || ""}
                onChange={(e) => setData({ ...data, templateCollection: e.target.value })}
                placeholder="{{collection}} | {{brand}}"
                data-testid="input-template-collection"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="templatePage">Page Title Template</Label>
              <Input
                id="templatePage"
                value={data?.templatePage || ""}
                onChange={(e) => setData({ ...data, templatePage: e.target.value })}
                placeholder="{{title}} | {{brand}}"
                data-testid="input-template-page"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="templateBlog">Blog Title Template</Label>
              <Input
                id="templateBlog"
                value={data?.templateBlog || ""}
                onChange={(e) => setData({ ...data, templateBlog: e.target.value })}
                placeholder="{{title}} | {{brand}} Blog"
                data-testid="input-template-blog"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="brandSuffix">Add Brand Suffix</Label>
              <p className="text-sm text-muted-foreground">Append brand name to all titles</p>
            </div>
            <Switch
              id="brandSuffix"
              checked={data?.brandSuffix ?? true}
              onCheckedChange={(checked) => setData({ ...data, brandSuffix: checked })}
              data-testid="switch-brand-suffix"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="fallbackOrder">Fallback Order</Label>
            <Select
              value={data?.fallbackOrder || "productTitle"}
              onValueChange={(value) => setData({ ...data, fallbackOrder: value })}
            >
              <SelectTrigger data-testid="select-fallback-order">
                <SelectValue placeholder="Select fallback" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="productTitle">Product Title</SelectItem>
                <SelectItem value="shortDescription">Short Description</SelectItem>
                <SelectItem value="fullDescription">Full Description</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">Fallback source when template variables are missing</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
