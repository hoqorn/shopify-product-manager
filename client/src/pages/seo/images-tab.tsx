import { useQuery } from "@tanstack/react-query";
import { Tile, Button, Tag, Dropdown, SkeletonText, Search as CarbonSearch } from "@carbon/react";
import { XCircle, TrendingUp, Wand2, Copy, AlertTriangle } from "lucide-react";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import { ErrorState } from "@/components/seo/shared";
import BulkFixButton from "@/components/seo/BulkFixButton";
import AiFixButton from "@/components/seo/AiFixButton";

export default function ImagesTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [issueFilter, setIssueFilter] = useState<string>("all");
  const { queryKey: imagesKey } = useQuickTestQuery("/api/seo-tools/image-audit");

  const { data, isLoading, isError } = useQuery<{
    results: Array<{
      productId: string; title: string; imageUrl: string | null; altText: string | null;
      score: number; issues: string[]; recommendations: string[];
      hasImage: boolean; altTextLength: number; filenameOptimized: boolean;
      suggestedAltText: string | null; suggestedFilename: string | null;
    }>;
    summary: { totalImages: number; missingImages: number; missingAltText: number; averageScore: number };
  }>({ queryKey: [imagesKey] });

  const filtered = useMemo(() => {
    if (!data?.results) return [];
    return data.results.filter(r => {
      if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (issueFilter === "missing-image" && r.hasImage) return false;
      if (issueFilter === "missing-alt" && r.altTextLength > 0) return false;
      if (issueFilter === "bad-filename" && r.filenameOptimized) return false;
      return true;
    });
  }, [data?.results, search, issueFilter]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: `${label} copied to clipboard` });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load image audit data." />;

  const summary = data?.summary;

  const imageFilterItems = [
    { id: "all", text: "All Products" },
    { id: "missing-image", text: "Missing Image" },
    { id: "missing-alt", text: "Missing Alt Text" },
    { id: "bad-filename", text: "Bad Filename" },
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid">
        <Tile><div className="text-sm text-secondary">Average Score</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.averageScore || 0}/100</div></Tile>
        <Tile><div className="text-sm text-secondary">With Images</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0e6027' }}>{summary?.totalImages || 0}</div></Tile>
        <Tile><div className="text-sm text-secondary">Missing Images</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#da1e28' }}>{summary?.missingImages || 0}</div></Tile>
        <Tile><div className="text-sm text-secondary">Missing Alt Text</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{summary?.missingAltText || 0}</div></Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.results?.filter(r => r.score < 80).map(r => r.productId) || []} label="AI Bulk Fix" />
      </div>

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            data-testid="input-search-images"
            size="md"
          />
        </div>
        <div style={{ width: '200px' }}>
          <Dropdown
            id="image-filter"
            label="All Issues"
            titleText=""
            items={imageFilterItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={imageFilterItems.find(i => i.id === issueFilter) || imageFilterItems[0]}
            onChange={({ selectedItem }: any) => setIssueFilter(selectedItem?.id || "all")}
            data-testid="select-image-filter"
            size="md"
          />
        </div>
      </div>

      <div className="space-y-4">
        {filtered.slice(0, 50).map(item => (
          <Tile key={item.productId}>
            <div className="flex-gap" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
              {item.imageUrl ? (
                <img src={item.imageUrl} alt={item.altText || ""} className="product-thumbnail" style={{ width: '48px', height: '48px' }} />
              ) : (
                <div style={{ width: '48px', height: '48px', borderRadius: '4px', background: 'var(--cds-layer-02)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <XCircle className="w-5 h-5" style={{ color: '#525252' }} />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                  <h4 className="font-medium text-sm truncate">{item.title}</h4>
                  <span className="text-sm font-semibold">{item.score}/100</span>
                  <AiFixButton productId={item.productId} fields={["imageAlt"]} label="AI Fix" />
                </div>
                {item.issues.length > 0 && (
                  <div className="flex-gap mt-1" style={{ flexWrap: 'wrap' }}>
                    {item.issues.map((issue, i) => <Tag key={i} type="cyan" size="sm">{issue}</Tag>)}
                  </div>
                )}
                {item.recommendations.length > 0 && (
                  <div className="mt-1">
                    {item.recommendations.map((rec, i) => (
                      <div key={i} className="text-xs text-secondary flex-gap" style={{ marginBottom: '2px' }}>
                        <TrendingUp className="w-3 h-3" style={{ flexShrink: 0 }} />
                        {rec}
                      </div>
                    ))}
                  </div>
                )}
                {item.suggestedAltText && (
                  <div className="flex-gap mt-2" style={{ alignItems: 'flex-start', background: 'var(--cds-layer-02)', borderRadius: '4px', padding: '0.5rem' }}>
                    <Wand2 className="w-3 h-3" style={{ flexShrink: 0, marginTop: '2px', color: '#525252' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-xs font-medium text-secondary" style={{ fontSize: '10px' }}>Suggested Alt Text</div>
                      <div className="text-xs mt-1">{item.suggestedAltText}</div>
                    </div>
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy alt text" onClick={() => copyText(item.suggestedAltText!, "Suggested alt text")} data-testid={`button-copy-alt-${item.productId}`} />
                  </div>
                )}
                {item.suggestedFilename && (
                  <div className="flex-gap mt-1" style={{ alignItems: 'flex-start', background: 'var(--cds-layer-02)', borderRadius: '4px', padding: '0.5rem' }}>
                    <Wand2 className="w-3 h-3" style={{ flexShrink: 0, marginTop: '2px', color: '#525252' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-xs font-medium text-secondary" style={{ fontSize: '10px' }}>Suggested Filename</div>
                      <div className="text-xs mt-1" style={{ fontFamily: 'monospace' }}>{item.suggestedFilename}</div>
                    </div>
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy filename" onClick={() => copyText(item.suggestedFilename!, "Suggested filename")} data-testid={`button-copy-filename-${item.productId}`} />
                  </div>
                )}
              </div>
            </div>
          </Tile>
        ))}
      </div>
    </div>
  );
}
