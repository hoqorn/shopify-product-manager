import { useQuery } from "@tanstack/react-query";
import { Package, RefreshCw, TrendingUp, AlertTriangle } from "lucide-react";
import { StatsCard } from "@/components/stats-card";
import { SyncHistory } from "@/components/sync-history";
import { ConnectShop } from "@/components/connect-shop";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Product, Shop, SyncLog } from "@shared/schema";

export default function Dashboard() {
  const { data: shop, isLoading: isLoadingShop } = useQuery<Shop>({
    queryKey: ["/api/shop"],
  });

  const { data: products = [], isLoading: isLoadingProducts } = useQuery<Product[]>({
    queryKey: ["/api/products"],
    enabled: !!shop?.isActive,
  });

  const { data: syncLogs = [], isLoading: isLoadingSyncLogs } = useQuery<SyncLog[]>({
    queryKey: ["/api/sync-logs"],
    enabled: !!shop?.isActive,
  });

  const handleConnect = (domain: string) => {
    const authUrl = `/api/auth/shopify?shop=${domain}`;
    const popup = window.open(authUrl, "shopify_oauth", "width=600,height=700,scrollbars=yes");
    
    if (!popup || popup.closed) {
      window.location.href = authUrl;
      return;
    }
    
    const checkPopup = setInterval(() => {
      if (popup.closed) {
        clearInterval(checkPopup);
        window.location.reload();
      }
    }, 500);
  };

  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.status === "active").length;
  const lowStockProducts = products.filter(
    (p) => (p.inventoryQuantity || 0) > 0 && (p.inventoryQuantity || 0) < 10
  ).length;
  const outOfStockProducts = products.filter((p) => (p.inventoryQuantity || 0) === 0).length;

  const isLoading = isLoadingShop || isLoadingProducts;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your Shopify product inventory
          </p>
        </div>
        {shop?.isActive && (
          <Button asChild>
            <a href="/sync" data-testid="button-sync-now">
              <RefreshCw className="w-4 h-4 mr-2" />
              Sync Now
            </a>
          </Button>
        )}
      </div>

      {!shop?.isActive && !isLoadingShop && (
        <ConnectShop shop={shop} onConnect={handleConnect} />
      )}

      {shop?.isActive && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {isLoading ? (
              [...Array(4)].map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-8 w-16" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="w-12 h-12 rounded-md" />
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <>
                <StatsCard
                  title="Total Products"
                  value={totalProducts}
                  subtitle={`${activeProducts} active`}
                  icon={Package}
                />
                <StatsCard
                  title="In Stock"
                  value={totalProducts - outOfStockProducts}
                  subtitle="Available for sale"
                  icon={TrendingUp}
                  trend={{ value: 5, isPositive: true }}
                />
                <StatsCard
                  title="Low Stock"
                  value={lowStockProducts}
                  subtitle="Less than 10 units"
                  icon={AlertTriangle}
                />
                <StatsCard
                  title="Out of Stock"
                  value={outOfStockProducts}
                  subtitle="Needs attention"
                  icon={Package}
                />
              </>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <SyncHistory logs={syncLogs.slice(0, 5)} isLoading={isLoadingSyncLogs} />
            
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="/products" data-testid="link-view-products">
                    <Package className="w-4 h-4 mr-2" />
                    View All Products
                  </a>
                </Button>
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="/sync" data-testid="link-sync-products">
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Sync Products
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
