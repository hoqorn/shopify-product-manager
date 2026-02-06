import { useQuery } from "@tanstack/react-query";
import { Package, RefreshCw, TrendingUp, AlertTriangle, BarChart3, Search } from "lucide-react";
import { StatsCard } from "@/components/stats-card";
import { SyncHistory } from "@/components/sync-history";
import { ConnectShop } from "@/components/connect-shop";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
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

  const { data: seoScores } = useQuery<{
    summary: { totalProducts: number; averageScore: number; gradeDistribution: Record<string, number> };
  }>({
    queryKey: ["/api/seo-tools/scores"],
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

          {seoScores?.summary && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  SEO Health
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 mb-3 flex-wrap">
                  <div>
                    <div className="text-3xl font-bold" data-testid="text-seo-avg-score">{seoScores.summary.averageScore}</div>
                    <div className="text-xs text-muted-foreground">Average Score</div>
                  </div>
                  <div className="flex-1">
                    <Progress value={seoScores.summary.averageScore} className="h-3" />
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {(["A", "B", "C", "D", "F"] as const).map(g => {
                    const count = seoScores.summary.gradeDistribution[g] || 0;
                    const colors: Record<string, string> = {
                      A: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
                      B: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
                      C: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
                      D: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
                      F: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
                    };
                    return (
                      <div key={g} className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${colors[g]}`} data-testid={`badge-dashboard-grade-${g}`}>
                        <span>{g}</span>
                        <span>{count}</span>
                      </div>
                    );
                  })}
                </div>
                <Button variant="outline" size="sm" className="w-full mt-3" asChild>
                  <a href="/seo-tools" data-testid="link-seo-tools">
                    <BarChart3 className="w-3 h-3 mr-1.5" />
                    View SEO Tools
                  </a>
                </Button>
              </CardContent>
            </Card>
          )}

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
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="/seo" data-testid="link-seo-audit">
                    <Search className="w-4 h-4 mr-2" />
                    Run SEO Audit
                  </a>
                </Button>
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="/seo-tools" data-testid="link-seo-tools-quick">
                    <BarChart3 className="w-4 h-4 mr-2" />
                    SEO Tools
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
