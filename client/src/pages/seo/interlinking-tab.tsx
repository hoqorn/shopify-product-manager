import { useQuery } from "@tanstack/react-query";
import { Tile, Button, Tag, Dropdown, SkeletonText, Search as CarbonSearch } from "@carbon/react";
import { GitBranch, AlertTriangle, ChevronDown, ChevronUp, ArrowRight, Layers } from "lucide-react";
import { useState, useMemo } from "react";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import { StrengthBar } from "@/components/seo/shared";
import BulkFixButton from "@/components/seo/BulkFixButton";

export default function InterlinkingTab() {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [minStrength, setMinStrength] = useState<string>("all");
  const { queryKey: interlinkKey } = useQuickTestQuery("/api/seo-tools/interlinking");

  const { data, isLoading, isError } = useQuery<{
    suggestions: Array<{
      productId: string;
      title: string;
      imageUrl: string | null;
      productType: string | null;
      vendor: string | null;
      relatedProducts: Array<{
        productId: string;
        title: string;
        imageUrl: string | null;
        handle: string | null;
        strength: number;
        reasons: string[];
      }>;
      linkCount: number;
    }>;
    summary: {
      totalProducts: number;
      productsWithLinks: number;
      totalSuggestions: number;
      averageConnections: number;
      clusters: Array<{ name: string; count: number; productIds: string[] }>;
    };
  }>({ queryKey: [interlinkKey] });

  const filtered = useMemo(() => {
    if (!data?.suggestions) return [];
    return data.suggestions.filter(s => {
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (minStrength !== "all") {
        const threshold = parseInt(minStrength);
        if (!s.relatedProducts.some(r => r.strength >= threshold)) return false;
      }
      return true;
    });
  }, [data?.suggestions, search, minStrength]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={3} />)}</div>;
  if (isError) return <Tile><div className="empty-state"><AlertTriangle style={{ color: '#da1e28' }} /><p className="text-sm text-secondary">Failed to load interlinking data. Please try again later.</p></div></Tile>;

  const summary = data?.summary;
  const clusters = summary?.clusters || [];

  const strengthItems = [
    { id: "all", text: "All Strengths" },
    { id: "70", text: "Strong (70%+)" },
    { id: "45", text: "Medium (45%+)" },
    { id: "25", text: "Weak (25%+)" },
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid">
        <Tile>
          <div className="text-sm text-secondary">Products Linked</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-products-linked">{summary?.productsWithLinks || 0}</div>
          <div className="text-xs text-secondary">of {summary?.totalProducts || 0} total</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Total Suggestions</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-total-suggestions">{summary?.totalSuggestions || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Avg Connections</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-avg-connections">{summary?.averageConnections || 0}</div>
          <div className="text-xs text-secondary">per product</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Product Clusters</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-cluster-count">{clusters.length}</div>
          <div className="text-xs text-secondary">groups found</div>
        </Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.suggestions?.filter(s => s.linkCount === 0).map(s => s.productId) || []} label="AI Bulk Fix" />
      </div>

      {clusters.length > 0 && (
        <Tile>
          <h4 className="section-title flex-gap mb-2">
            <Layers className="w-4 h-4" /> Product Clusters
          </h4>
          <p className="section-description">Groups of related products by type</p>
          <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
            {clusters.slice(0, 12).map(cluster => (
              <Tag key={cluster.name} type="cool-gray" size="sm" data-testid={`badge-cluster-${cluster.name}`}>
                {cluster.name} ({cluster.count})
              </Tag>
            ))}
          </div>
        </Tile>
      )}

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            data-testid="input-search-interlink"
            size="md"
          />
        </div>
        <div style={{ width: '200px' }}>
          <Dropdown
            id="strength-filter"
            label="All Strengths"
            titleText=""
            items={strengthItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={strengthItems.find(i => i.id === minStrength) || strengthItems[0]}
            onChange={({ selectedItem }: any) => setMinStrength(selectedItem?.id || "all")}
            data-testid="select-strength-filter"
            size="md"
          />
        </div>
      </div>

      <div className="text-sm text-secondary">{filtered.length} products with suggestions</div>

      <div className="space-y-4">
        {filtered.map(suggestion => (
          <Tile key={suggestion.productId}>
            <div className="flex-gap" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '4px', background: 'var(--cds-layer-02)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <GitBranch className="w-4 h-4" style={{ color: '#525252' }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                  <h4 className="font-medium text-sm truncate" data-testid={`text-interlink-product-${suggestion.productId}`}>{suggestion.title}</h4>
                  <Tag type="cool-gray" size="sm">{suggestion.linkCount} link{suggestion.linkCount !== 1 ? "s" : ""}</Tag>
                </div>
                <div className="flex-gap mt-1 text-xs text-secondary" style={{ flexWrap: 'wrap' }}>
                  {suggestion.productType && <span>{suggestion.productType}</span>}
                  {suggestion.vendor && <span>{suggestion.vendor}</span>}
                </div>
                <Button kind="ghost" size="sm" onClick={() => toggleExpand(suggestion.productId)} data-testid={`button-expand-interlink-${suggestion.productId}`} style={{ marginTop: '0.5rem' }}>
                  {expanded.has(suggestion.productId) ? <ChevronUp className="w-3 h-3 mr-2" /> : <ChevronDown className="w-3 h-3 mr-2" />}
                  {expanded.has(suggestion.productId) ? "Hide" : "Show"} connections
                </Button>
                {expanded.has(suggestion.productId) && (
                  <div className="mt-3 space-y-4">
                    {suggestion.relatedProducts.map(related => (
                      <div key={related.productId} style={{ border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '0.75rem' }}>
                        <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                          <div className="flex-gap" style={{ minWidth: 0, flex: 1 }}>
                            <ArrowRight className="w-3 h-3" style={{ color: '#525252', flexShrink: 0 }} />
                            <span className="text-sm font-medium truncate">{related.title}</span>
                          </div>
                        </div>
                        <StrengthBar strength={related.strength} />
                        <div className="flex-gap mt-2" style={{ flexWrap: 'wrap' }}>
                          {related.reasons.map((reason, idx) => (
                            <Tag key={idx} type="cyan" size="sm">
                              {reason}
                            </Tag>
                          ))}
                        </div>
                        {related.handle && (
                          <div className="text-xs text-secondary mt-1">/products/{related.handle}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Tile>
        ))}
        {filtered.length === 0 && (
          <Tile>
            <div className="empty-state">
              <GitBranch />
              <p className="text-sm text-secondary">No interlinking suggestions found matching your filters.</p>
            </div>
          </Tile>
        )}
      </div>
    </div>
  );
}
