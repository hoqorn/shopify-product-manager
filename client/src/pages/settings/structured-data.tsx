import { Code } from "lucide-react";
import { SettingsPageLayout } from "@/components/settings-page-layout";
import { Toggle } from '@carbon/react';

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
            <Toggle
              id="enableProductSchema"
              labelText="Enable Product Schema"
              labelA="Off"
              labelB="On"
              toggled={data?.enableProductSchema ?? true}
              onToggle={(checked: boolean) => setData({ ...data, enableProductSchema: checked })}
              data-testid="switch-product-schema"
            />
            <p className="text-sm text-secondary">Add Product structured data to pages</p>

            <Toggle
              id="includeOffers"
              labelText="Include Offers"
              labelA="Off"
              labelB="On"
              toggled={data?.includeOffers ?? true}
              onToggle={(checked: boolean) => setData({ ...data, includeOffers: checked })}
              data-testid="switch-offers"
            />
            <p className="text-sm text-secondary">Add price and availability</p>

            <Toggle
              id="includeAvailability"
              labelText="Include Availability"
              labelA="Off"
              labelB="On"
              toggled={data?.includeAvailability ?? true}
              onToggle={(checked: boolean) => setData({ ...data, includeAvailability: checked })}
              data-testid="switch-availability"
            />
            <p className="text-sm text-secondary">Add stock status</p>

            <Toggle
              id="includeBrand"
              labelText="Include Brand"
              labelA="Off"
              labelB="On"
              toggled={data?.includeBrand ?? true}
              onToggle={(checked: boolean) => setData({ ...data, includeBrand: checked })}
              data-testid="switch-brand"
            />
            <p className="text-sm text-secondary">Add brand information</p>

            <Toggle
              id="includeGtinMpn"
              labelText="Include GTIN/MPN"
              labelA="Off"
              labelB="On"
              toggled={data?.includeGtinMpn ?? true}
              onToggle={(checked: boolean) => setData({ ...data, includeGtinMpn: checked })}
              data-testid="switch-gtin"
            />
            <p className="text-sm text-secondary">Add product identifiers</p>

            <Toggle
              id="includeAggregateRating"
              labelText="Include Aggregate Rating"
              labelA="Off"
              labelB="On"
              toggled={data?.includeAggregateRating ?? false}
              onToggle={(checked: boolean) => setData({ ...data, includeAggregateRating: checked })}
              data-testid="switch-rating"
            />
            <p className="text-sm text-secondary">Add review ratings</p>
          </div>

          <h3 className="font-medium" style={{ paddingTop: '1rem' }}>Other Schemas</h3>
          <div className="space-y-4 pl-4 border-l-2 border-muted">
            <Toggle
              id="breadcrumbSchema"
              labelText="Breadcrumb Schema"
              labelA="Off"
              labelB="On"
              toggled={data?.breadcrumbSchema ?? true}
              onToggle={(checked: boolean) => setData({ ...data, breadcrumbSchema: checked })}
              data-testid="switch-breadcrumb"
            />
            <p className="text-sm text-secondary">Add navigation breadcrumbs</p>

            <Toggle
              id="organizationSchema"
              labelText="Organization Schema"
              labelA="Off"
              labelB="On"
              toggled={data?.organizationSchema ?? true}
              onToggle={(checked: boolean) => setData({ ...data, organizationSchema: checked })}
              data-testid="switch-organization"
            />
            <p className="text-sm text-secondary">Add business information</p>
          </div>
        </div>
      )}
    </SettingsPageLayout>
  );
}
