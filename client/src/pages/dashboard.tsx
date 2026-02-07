import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Package, RefreshCw, TrendingUp, AlertTriangle, BarChart3, Search } from "lucide-react";
import { StatsCard } from "@/components/stats-card";
import { SyncHistory } from "@/components/sync-history";
import { ConnectShop } from "@/components/connect-shop";
import { Tile, Button, ProgressBar, SkeletonPlaceholder } from "@carbon/react";
import type { Product, Shop, SyncLog } from "@shared/schema";

export default function Dashboard() {
  const [, navigate] = useLocation();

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
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="text-secondary">
            Overview of your Shopify product inventory
          </p>
        </div>
        {shop?.isActive && (
          <Button
            kind="primary"
            onClick={() => navigate("/sync")}
            data-testid="button-sync-now"
            renderIcon={() => <RefreshCw className="w-4 h-4" />}
          >
            Sync Now
          </Button>
        )}
      </div>

      {!shop?.isActive && !isLoadingShop && (
        <ConnectShop shop={shop} onConnect={handleConnect} />
      )}

      {shop?.isActive && (
        <>
          <div className="stats-grid">
            {isLoading ? (
              [...Array(4)].map((_, i) => (
                <Tile key={i} className="stat-tile">
                  <SkeletonPlaceholder style={{ width: '100%', height: '80px' }} />
                </Tile>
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
            <Tile>
              <div className="flex-gap mb-3">
                <BarChart3 className="w-4 h-4" />
                <h4 className="font-semibold">SEO Health</h4>
              </div>
              <div className="flex-gap-lg mb-3" style={{ flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '1.875rem', fontWeight: 600 }} data-testid="text-seo-avg-score">{seoScores.summary.averageScore}</div>
                  <div className="text-xs text-secondary">Average Score</div>
                </div>
                <div style={{ flex: 1 }}>
                  <ProgressBar label="SEO Score" value={seoScores.summary.averageScore} max={100} hideLabel />
                </div>
              </div>
              <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                {(["A", "B", "C", "D", "F"] as const).map(g => {
                  const count = seoScores.summary.gradeDistribution[g] || 0;
                  return (
                    <span key={g} className={`seo-grade grade-${g}`} data-testid={`badge-dashboard-grade-${g}`}>
                      <span>{g}</span>
                      <span>{count}</span>
                    </span>
                  );
                })}
              </div>
              <Button
                kind="tertiary"
                size="sm"
                className="w-full mt-3"
                onClick={() => navigate("/seo-tools")}
                data-testid="link-seo-tools"
                renderIcon={() => <BarChart3 className="w-3 h-3" />}
              >
                View SEO Tools
              </Button>
            </Tile>
          )}

          <div className="two-column-grid">
            <SyncHistory logs={syncLogs.slice(0, 5)} isLoading={isLoadingSyncLogs} />
            
            <Tile>
              <h4 className="font-semibold mb-3">Quick Actions</h4>
              <div className="space-y-4">
                <Button
                  kind="tertiary"
                  className="w-full"
                  onClick={() => navigate("/products")}
                  data-testid="link-view-products"
                  renderIcon={() => <Package className="w-4 h-4" />}
                >
                  View All Products
                </Button>
                <Button
                  kind="tertiary"
                  className="w-full"
                  onClick={() => navigate("/sync")}
                  data-testid="link-sync-products"
                  renderIcon={() => <RefreshCw className="w-4 h-4" />}
                >
                  Sync Products
                </Button>
                <Button
                  kind="tertiary"
                  className="w-full"
                  onClick={() => navigate("/seo")}
                  data-testid="link-seo-audit"
                  renderIcon={() => <Search className="w-4 h-4" />}
                >
                  Run SEO Audit
                </Button>
                <Button
                  kind="tertiary"
                  className="w-full"
                  onClick={() => navigate("/seo-tools")}
                  data-testid="link-seo-tools-quick"
                  renderIcon={() => <BarChart3 className="w-4 h-4" />}
                >
                  SEO Tools
                </Button>
              </div>
            </Tile>
          </div>
        </>
      )}
    </div>
  );
}
