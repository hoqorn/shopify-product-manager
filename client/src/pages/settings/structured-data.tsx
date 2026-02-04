import { Code } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function StructuredDataSettings() {
  return (
    <SettingsPageLayout
      section="structuredData"
      title="Structured Data"
      description="Configure JSON-LD schema settings"
      icon={<Code className="w-6 h-6" />}
    >
      {(data, setData) => (
        <div className="space-y-6">
          <h3 className="font-medium">Product Schema</h3>
          <div className="space-y-4 pl-4 border-l-2 border-muted">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="enableProductSchema">Enable Product Schema</Label>
                <p className="text-sm text-muted-foreground">Add Product structured data to pages</p>
              </div>
              <Switch
                id="enableProductSchema"
                checked={data?.enableProductSchema ?? true}
                onCheckedChange={(checked) => setData({ ...data, enableProductSchema: checked })}
                data-testid="switch-product-schema"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="includeOffers">Include Offers</Label>
                <p className="text-sm text-muted-foreground">Add price and availability</p>
              </div>
              <Switch
                id="includeOffers"
                checked={data?.includeOffers ?? true}
                onCheckedChange={(checked) => setData({ ...data, includeOffers: checked })}
                data-testid="switch-offers"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="includeAvailability">Include Availability</Label>
                <p className="text-sm text-muted-foreground">Add stock status</p>
              </div>
              <Switch
                id="includeAvailability"
                checked={data?.includeAvailability ?? true}
                onCheckedChange={(checked) => setData({ ...data, includeAvailability: checked })}
                data-testid="switch-availability"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="includeBrand">Include Brand</Label>
                <p className="text-sm text-muted-foreground">Add brand information</p>
              </div>
              <Switch
                id="includeBrand"
                checked={data?.includeBrand ?? true}
                onCheckedChange={(checked) => setData({ ...data, includeBrand: checked })}
                data-testid="switch-brand"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="includeGtinMpn">Include GTIN/MPN</Label>
                <p className="text-sm text-muted-foreground">Add product identifiers</p>
              </div>
              <Switch
                id="includeGtinMpn"
                checked={data?.includeGtinMpn ?? true}
                onCheckedChange={(checked) => setData({ ...data, includeGtinMpn: checked })}
                data-testid="switch-gtin"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="includeAggregateRating">Include Aggregate Rating</Label>
                <p className="text-sm text-muted-foreground">Add review ratings</p>
              </div>
              <Switch
                id="includeAggregateRating"
                checked={data?.includeAggregateRating ?? false}
                onCheckedChange={(checked) => setData({ ...data, includeAggregateRating: checked })}
                data-testid="switch-rating"
              />
            </div>
          </div>

          <h3 className="font-medium pt-4">Other Schemas</h3>
          <div className="space-y-4 pl-4 border-l-2 border-muted">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="breadcrumbSchema">Breadcrumb Schema</Label>
                <p className="text-sm text-muted-foreground">Add navigation breadcrumbs</p>
              </div>
              <Switch
                id="breadcrumbSchema"
                checked={data?.breadcrumbSchema ?? true}
                onCheckedChange={(checked) => setData({ ...data, breadcrumbSchema: checked })}
                data-testid="switch-breadcrumb"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="organizationSchema">Organization Schema</Label>
                <p className="text-sm text-muted-foreground">Add business information</p>
              </div>
              <Switch
                id="organizationSchema"
                checked={data?.organizationSchema ?? true}
                onCheckedChange={(checked) => setData({ ...data, organizationSchema: checked })}
                data-testid="switch-organization"
              />
            </div>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
