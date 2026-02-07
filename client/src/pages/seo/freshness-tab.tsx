import { useQuery } from "@tanstack/react-query";
import { Tile, Tag, SkeletonText } from "@carbon/react";
import { CheckCircle, RefreshCw } from "lucide-react";
import { useMemo } from "react";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import { ErrorState } from "@/components/seo/shared";
import BulkFixButton from "@/components/seo/BulkFixButton";

export default function FreshnessTab() {
  const { queryKey: staleKey } = useQuickTestQuery("/api/seo-tools/stale-content");
  const { data, isLoading, isError } = useQuery<{
    staleProducts: Array<{
      productId: string; title: string; lastSyncedAt: string | null;
      daysSinceUpdate: number; severity: string;
    }>;
    freshCount: number; staleCount: number; averageAge: number;
  }>({ queryKey: [staleKey] });

  const severityCounts = useMemo(() => {
    if (!data?.staleProducts) return { critical: 0, warning: 0, info: 0 };
    return data.staleProducts.reduce(
      (acc, p) => {
        if (p.severity === "critical") acc.critical++;
        else if (p.severity === "warning") acc.warning++;
        else acc.info++;
        return acc;
      },
      { critical: 0, warning: 0, info: 0 }
    );
  }, [data?.staleProducts]);

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load freshness data." />;

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <Tile><div className="text-sm text-secondary">Good Content</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0e6027' }}>{data?.freshCount || 0}</div><div className="text-xs text-secondary">Well-structured descriptions</div></Tile>
        <Tile><div className="text-sm text-secondary">Needs Improvement</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{data?.staleCount || 0}</div><div className="text-xs text-secondary">Thin or missing content</div></Tile>
        <Tile><div className="text-sm text-secondary">Content Quality</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{data?.averageAge || 0}<span className="text-sm text-secondary">/100</span></div><div className="text-xs text-secondary">average score</div></Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.staleProducts?.map(p => p.productId) || []} label="AI Bulk Fix" />
      </div>

      {(data?.staleCount || 0) > 0 && (
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <Tile>
            <div className="flex-gap">
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#da1e28', flexShrink: 0 }} />
              <span className="text-sm text-secondary">Critical</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#da1e28' }}>{severityCounts.critical}</div>
          </Tile>
          <Tile>
            <div className="flex-gap">
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#8e6a00', flexShrink: 0 }} />
              <span className="text-sm text-secondary">Warning</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{severityCounts.warning}</div>
          </Tile>
          <Tile>
            <div className="flex-gap">
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#0043ce', flexShrink: 0 }} />
              <span className="text-sm text-secondary">Info</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0043ce' }}>{severityCounts.info}</div>
          </Tile>
        </div>
      )}

      {(data?.staleProducts?.length || 0) > 0 ? (
        <div className="space-y-4">
          <div className="flex-gap text-xs text-secondary mb-2">
            <RefreshCw className="w-3 h-3" style={{ flexShrink: 0 }} />
            <span>Products with thin descriptions or missing structure need content improvements</span>
          </div>
          {data!.staleProducts.slice(0, 50).map(item => (
            <Tile key={item.productId}>
              <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                <div className="flex-gap" style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, background: item.severity === "critical" ? '#da1e28' : item.severity === "warning" ? '#8e6a00' : '#0043ce' }} />
                  <span className="font-medium text-sm truncate">{item.title}</span>
                </div>
                <div className="flex-gap">
                  <Tag type={item.severity === "critical" ? "red" : "cyan"} size="sm">
                    {item.daysSinceUpdate} days
                  </Tag>
                  {item.lastSyncedAt && (
                    <span className="text-xs text-secondary">
                      {new Date(item.lastSyncedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            </Tile>
          ))}
        </div>
      ) : (
        <Tile>
          <div className="empty-state">
            <CheckCircle style={{ color: '#0e6027' }} />
            <h3>All Content is Fresh</h3>
            <p>Your products have been updated recently.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}
