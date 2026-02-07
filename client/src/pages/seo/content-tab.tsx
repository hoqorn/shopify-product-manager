import { useQuery } from "@tanstack/react-query";
import { Tile, Tag, SkeletonText } from "@carbon/react";
import { FileText, AlertTriangle, CheckCircle, Shield } from "lucide-react";
import { useMemo } from "react";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import { ErrorState } from "@/components/seo/shared";
import BulkFixButton from "@/components/seo/BulkFixButton";
import AiFixButton from "@/components/seo/AiFixButton";

export default function ContentCheckTab() {
  const { queryKey: contentKey } = useQuickTestQuery("/api/seo-tools/duplicate-content");
  const { data, isLoading, isError } = useQuery<{
    groups: Array<{ similarity: number; products: Array<{ productId: string; title: string; descriptionPreview: string }> }>;
    thinContent: Array<{ productId: string; title: string; wordCount: number; reason: string }>;
    supplierUrls: Array<{ productId: string; title: string; urls: string[] }>;
  }>({ queryKey: [contentKey] });

  const allProductIds = useMemo(() => {
    const ids = new Set<string>();
    data?.groups?.forEach(g => g.products.forEach(p => ids.add(p.productId)));
    data?.thinContent?.forEach(p => ids.add(p.productId));
    data?.supplierUrls?.forEach(p => ids.add(p.productId));
    return Array.from(ids);
  }, [data]);

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load content analysis." />;

  return (
    <div className="space-y-6">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <Tile>
          <div className="flex-gap"><FileText className="w-4 h-4" style={{ color: '#da1e28' }} /><span className="text-sm text-secondary">Duplicate Groups</span></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-duplicate-groups">{data?.groups.length || 0}</div>
        </Tile>
        <Tile>
          <div className="flex-gap"><AlertTriangle className="w-4 h-4" style={{ color: '#8e6a00' }} /><span className="text-sm text-secondary">Thin Content</span></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{data?.thinContent.length || 0}</div>
        </Tile>
        <Tile>
          <div className="flex-gap"><Shield className="w-4 h-4" style={{ color: '#da1e28' }} /><span className="text-sm text-secondary">Supplier URLs</span></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{data?.supplierUrls.length || 0}</div>
        </Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={allProductIds} label="AI Bulk Fix" />
      </div>

      {(data?.groups.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Duplicate Content Groups</h3>
          <div className="space-y-4">
            {data!.groups.map((group, gi) => (
              <Tile key={gi}>
                <div className="flex-gap mb-2">
                  <Tag type="red" size="sm">{group.similarity}% similar</Tag>
                  <span className="text-xs text-secondary">{group.products.length} products</span>
                </div>
                <div className="space-y-4">
                  {group.products.map(p => (
                    <div key={p.productId} style={{ paddingLeft: '0.75rem', borderLeft: '2px solid var(--cds-border-subtle)' }}>
                      <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="font-medium text-sm">{p.title}</div>
                          <div className="text-xs text-secondary mt-1" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.descriptionPreview}</div>
                        </div>
                        <AiFixButton productId={p.productId} fields={["description"]} label="Rewrite" />
                      </div>
                    </div>
                  ))}
                </div>
              </Tile>
            ))}
          </div>
        </div>
      )}

      {(data?.thinContent.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Thin Content</h3>
          <div className="space-y-4">
            {data!.thinContent.map(item => (
              <Tile key={item.productId}>
                <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <div className="font-medium text-sm">{item.title}</div>
                    <div className="text-xs text-secondary">{item.reason}</div>
                  </div>
                  <div className="flex-gap">
                    <Tag type="cyan" size="sm">{item.wordCount} words</Tag>
                    <AiFixButton productId={item.productId} fields={["description"]} label="AI Fix" />
                  </div>
                </div>
              </Tile>
            ))}
          </div>
        </div>
      )}

      {(data?.supplierUrls.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Supplier URLs Detected</h3>
          <div className="space-y-4">
            {data!.supplierUrls.map(item => (
              <Tile key={item.productId}>
                <div className="font-medium text-sm">{item.title}</div>
                <div className="flex-gap mt-1" style={{ flexWrap: 'wrap' }}>
                  {item.urls.map((url, i) => (
                    <Tag key={i} type="red" size="sm" style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{url.substring(0, 60)}...</Tag>
                  ))}
                </div>
                <div className="flex-gap mt-2 text-xs" style={{ color: '#8e6a00' }}>
                  <AlertTriangle className="w-3 h-3" style={{ flexShrink: 0 }} />
                  <span>Remove supplier URLs before publishing</span>
                </div>
              </Tile>
            ))}
          </div>
        </div>
      )}

      {!data?.groups.length && !data?.thinContent.length && !data?.supplierUrls.length && (
        <Tile>
          <div className="empty-state">
            <CheckCircle style={{ color: '#0e6027' }} />
            <h3>No Content Issues Found</h3>
            <p>Your product content looks unique and well-written.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}
